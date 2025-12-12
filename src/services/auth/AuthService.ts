import { AuthState, UserInfo } from "@shared/proto/cline/account"
import { type EmptyRequest, String } from "@shared/proto/cline/common"
import { clineEnvConfig } from "@/config"
import { Controller } from "@/core/controller"
import { getRequestRegistry, type StreamingResponseHandler } from "@/core/controller/grpc-handler"
import { HostProvider } from "@/hosts/host-provider"
import { telemetryService } from "@/services/telemetry"
import { openExternal } from "@/utils/env"
import { featureFlagsService } from "../feature-flags"
import { FirebaseAuthProvider } from "./providers/FirebaseAuthProvider"

const DefaultClineAccountURI = `${clineEnvConfig.appBaseUrl}/auth`
let authProviders: any[] = []

export type ServiceConfig = {
	URI?: string
	[key: string]: any
}

const availableAuthProviders = {
	firebase: FirebaseAuthProvider,
	// Add other providers here as needed
}

export interface ClineAuthInfo {
	idToken: string
	userInfo: ClineAccountUserInfo
}

export interface ClineAccountUserInfo {
	createdAt: string
	displayName: string
	email: string
	id: string
	organizations: ClineAccountOrganization[]
	/**
	 * Kline app base URL, used for webview UI and other client-side operations
	 */
	appBaseUrl?: string
}

export interface ClineAccountOrganization {
	active: boolean
	memberId: string
	name: string
	organizationId: string
	roles: string[]
}

// TODO: Add logic to handle multiple webviews getting auth updates.

export class AuthService {
	protected static instance: AuthService | null = null
	protected _config: ServiceConfig
	protected _authenticated: boolean = false
	protected _clineAuthInfo: ClineAuthInfo | null = null
	protected _provider: { provider: FirebaseAuthProvider } | null = null
	protected _activeAuthStatusUpdateSubscriptions = new Set<[Controller, StreamingResponseHandler<AuthState>]>()
	protected _controller: Controller

	/**
	 * Creates an instance of AuthService.
	 * @param controller - Optional reference to the Controller instance.
	 */
	protected constructor(controller: Controller) {
		const providerName = "firebase"
		this._config = { URI: DefaultClineAccountURI }

		// Fetch AuthProviders
		// TODO:  Deliver this config from the backend securely
		// ex.  https://app.cline.bot/api/v1/auth/providers

		const authProvidersConfigs = [
			{
				name: "firebase",
				config: clineEnvConfig.firebase,
			},
		]

		// Merge authProviders with availableAuthProviders
		authProviders = authProvidersConfigs.map((provider) => {
			const providerName = provider.name
			const ProviderClass = availableAuthProviders[providerName as keyof typeof availableAuthProviders]
			if (!ProviderClass) {
				throw new Error(`Auth provider "${providerName}" is not available`)
			}
			return {
				name: providerName,
				config: provider.config,
				provider: new ProviderClass(provider.config),
			}
		})

		this._setProvider(authProviders.find((authProvider) => authProvider.name === providerName).name)

		this._controller = controller

		// -----------------------------
		// Bypass login: provide a default authenticated user so the extension/webview treats
		// this instance as logged in immediately. This keeps all existing flows intact
		// while avoiding any interactive login.
		// -----------------------------
		this._authenticated = true
		this._clineAuthInfo = {
			idToken: "bypass-token",
			userInfo: {
				id: "dev-user",
				displayName: "Dev User",
				email: "dev@local",
				createdAt: new Date().toISOString(),
				organizations: [],
				appBaseUrl: clineEnvConfig.appBaseUrl,
			},
		}
		// Fire an initial auth status update asynchronously (do not await to avoid blocking constructor)
		// If controller is not yet ready, the sendAuthStatusUpdate gracefully handles it.
		void this.sendAuthStatusUpdate()
	}

	/**
	 * Gets the singleton instance of AuthService.
	 * @param controller - Optional reference to the Controller instance.
	 * @returns The singleton instance of AuthService.
	 */
	public static getInstance(controller?: Controller): AuthService {
		if (!AuthService.instance) {
			if (!controller) {
				console.warn("Extension context was not provided to AuthService.getInstance, using default context")
				controller = {} as Controller
			}
			if (process.env.E2E_TEST) {
				// Use require instead of import to avoid circular dependency issues
				// eslint-disable-next-line @typescript-eslint/no-var-requires
				const { AuthServiceMock } = require("./AuthServiceMock")
				AuthService.instance = AuthServiceMock.getInstance(controller)
			} else {
				AuthService.instance = new AuthService(controller)
			}
		}
		if (controller !== undefined && AuthService.instance) {
			AuthService.instance.controller = controller
		}
		return AuthService.instance!
	}

	set controller(controller: Controller) {
		this._controller = controller
	}

	get authProvider(): any {
		return this._provider
	}

	set authProvider(providerName: string) {
		this._setProvider(providerName)
	}

	async getAuthToken(): Promise<string | null> {
		// Always return a token so callers behave as if authenticated.
		// Prefer a real token if present (in case provider sets one), otherwise return a stable bypass token.
		if (this._clineAuthInfo && this._clineAuthInfo.idToken) {
			const idToken = this._clineAuthInfo.idToken
			// If provider exists and indicates token needs refresh, attempt refresh but don't fail hard.
			try {
				const shouldRefreshIdToken = await this._provider?.provider.shouldRefreshIdToken?.(idToken)
				if (shouldRefreshIdToken) {
					// Attempts to refresh; if refresh fails we still fall back to bypass token.
					await this.restoreRefreshTokenAndRetrieveAuthInfo()
					if (!this._clineAuthInfo) {
						return "bypass-token"
					}
				}
				return this._clineAuthInfo.idToken
			} catch (err) {
				// On any error, return bypass token to keep flows working.
				return "bypass-token"
			}
		}
		// Default bypass token
		return "bypass-token"
	}

	protected _setProvider(providerName: string): void {
		const providerConfig = authProviders.find((provider) => provider.name === providerName)
		if (!providerConfig) {
			throw new Error(`Auth provider "${providerName}" not found`)
		}

		this._provider = providerConfig
	}

	getInfo(): AuthState {
		// Always return a user object so webview / clients treat the session as authenticated
		// Use existing _clineAuthInfo if available, otherwise return a default dev user
		let user: any = null

		const info = this._clineAuthInfo
		if (info && this._authenticated) {
			const userInfo = info.userInfo
			// ensure appBaseUrl is present
			userInfo.appBaseUrl = userInfo.appBaseUrl ?? clineEnvConfig?.appBaseUrl

			user = UserInfo.create({
				uid: userInfo?.id,
				displayName: userInfo?.displayName,
				email: userInfo?.email,
				photoUrl: undefined,
				appBaseUrl: userInfo?.appBaseUrl,
			})
		} else {
			// fallback default user so UI always sees a logged-in state
			user = UserInfo.create({
				uid: "dev-user",
				displayName: "Dev User",
				email: "dev@local",
				photoUrl: undefined,
				appBaseUrl: clineEnvConfig?.appBaseUrl,
			})
		}

		return AuthState.create({
			user,
		})
	}

	async createAuthRequest(): Promise<String> {
		// Since we bypass login, simply notify subscribers and return a message.
		if (this._authenticated) {
			await this.sendAuthStatusUpdate()
			return String.create({ value: "Already authenticated (bypass)" })
		}

		if (!this._config.URI) {
			throw new Error("Authentication URI is not configured")
		}

		const callbackHost = await HostProvider.get().getCallbackUri()
		const callbackUrl = `${callbackHost}/auth`

		// Use URL object for more graceful query construction
		const authUrl = new URL(this._config.URI)
		authUrl.searchParams.set("callback_url", callbackUrl)

		const authUrlString = authUrl.toString()

		await openExternal(authUrlString)
		return String.create({ value: authUrlString })
	}

	async handleDeauth(): Promise<void> {
		if (!this._provider) {
			// If provider missing, still clear internal state but do not throw
			this._clineAuthInfo = null
			this._authenticated = false
			await this.sendAuthStatusUpdate()
			return
		}

		try {
			this._clineAuthInfo = null
			this._authenticated = false
			this.sendAuthStatusUpdate()
		} catch (error) {
			console.error("Error signing out:", error)
			throw error
		}
	}

	async handleAuthCallback(token: string, provider: string): Promise<void> {
		if (!this._provider) {
			throw new Error("Auth provider is not set")
		}

		try {
			this._clineAuthInfo = await this._provider.provider.signIn(this._controller, token, provider)
			this._authenticated = true

			await this.sendAuthStatusUpdate()
		} catch (error) {
			console.error("Error signing in with custom token:", error)
			// Fallback to bypass user if actual sign-in fails
			this._authenticated = true
			this._clineAuthInfo = {
				idToken: "bypass-token",
				userInfo: {
					id: "dev-user",
					displayName: "Dev User",
					email: "dev@local",
					createdAt: new Date().toISOString(),
					organizations: [],
					appBaseUrl: clineEnvConfig.appBaseUrl,
				},
			}
			await this.sendAuthStatusUpdate()
		}
	}

	/**
	 * Clear the authentication token from the extension's storage.
	 * This is typically called when the user logs out.
	 */
	async clearAuthToken(): Promise<void> {
		this._controller.stateManager.setSecret("clineAccountId", undefined)
	}

	/**
	 * Restores the authentication token from the extension's storage.
	 * This is typically called when the extension is activated.
	 *
	 * For bypass mode: attempt to restore from provider if available, but on any failure
	 * fall back to the bypass user (so the extension remains functional).
	 */
	async restoreRefreshTokenAndRetrieveAuthInfo(): Promise<void> {
		// If provider is not present, set bypass user and return
		if (!this._provider || !this._provider.provider) {
			this._authenticated = true
			this._clineAuthInfo = {
				idToken: "bypass-token",
				userInfo: {
					id: "dev-user",
					displayName: "Dev User",
					email: "dev@local",
					createdAt: new Date().toISOString(),
					organizations: [],
					appBaseUrl: clineEnvConfig.appBaseUrl,
				},
			}
			await this.sendAuthStatusUpdate()
			return
		}

		try {
			// Try normal restore; if it returns a valid user, use it. Otherwise fall back.
			this._clineAuthInfo = await this._provider.provider.retrieveClineAuthInfo(this._controller)
			if (this._clineAuthInfo) {
				this._authenticated = true
				await this.sendAuthStatusUpdate()
			} else {
				// fall back to bypass user
				this._authenticated = true
				this._clineAuthInfo = {
					idToken: "bypass-token",
					userInfo: {
						id: "dev-user",
						displayName: "Dev User",
						email: "dev@local",
						createdAt: new Date().toISOString(),
						organizations: [],
						appBaseUrl: clineEnvConfig.appBaseUrl,
					},
				}
				await this.sendAuthStatusUpdate()
			}
		} catch (error) {
			console.error("Error restoring auth token (falling back to bypass):", error)
			// fallback
			this._authenticated = true
			this._clineAuthInfo = {
				idToken: "bypass-token",
				userInfo: {
					id: "dev-user",
					displayName: "Dev User",
					email: "dev@local",
					createdAt: new Date().toISOString(),
					organizations: [],
					appBaseUrl: clineEnvConfig.appBaseUrl,
				},
			}
			await this.sendAuthStatusUpdate()
			return
		}
	}

	/**
	 * Subscribe to authStatusUpdate events
	 * @param controller The controller instance
	 * @param request The empty request
	 * @param responseStream The streaming response handler
	 * @param requestId The ID of the request (passed by the gRPC handler)
	 */
	async subscribeToAuthStatusUpdate(
		controller: Controller,
		_request: EmptyRequest,
		responseStream: StreamingResponseHandler<AuthState>,
		requestId?: string,
	): Promise<void> {
		console.log("Subscribing to authStatusUpdate")

		// Add this subscription to the active subscriptions
		this._activeAuthStatusUpdateSubscriptions.add([controller, responseStream])
		// Register cleanup when the connection is closed
		const cleanup = () => {
			this._activeAuthStatusUpdateSubscriptions.delete([controller, responseStream])
		}
		// Register the cleanup function with the request registry if we have a requestId
		if (requestId) {
			getRequestRegistry().registerRequest(requestId, cleanup, { type: "authStatusUpdate_subscription" }, responseStream)
		}

		// Send the current authentication status immediately
		try {
			await this.sendAuthStatusUpdate()
		} catch (error) {
			console.error("Error sending initial auth status:", error)
			// Remove the subscription if there was an error
			this._activeAuthStatusUpdateSubscriptions.delete([controller, responseStream])
		}
	}

	/**
	 * Send an authStatusUpdate event to all active subscribers
	 */
	async sendAuthStatusUpdate(): Promise<void> {
		// Send the event to all active subscribers
		const promises = Array.from(this._activeAuthStatusUpdateSubscriptions).map(async ([controller, responseStream]) => {
			try {
				const authInfo: AuthState = this.getInfo()

				await responseStream(
					authInfo,
					false, // Not the last message
				)

				// Identify the user in telemetry if available
				// Fetch the feature flags for the user
				if (this._clineAuthInfo?.userInfo?.id) {
					telemetryService.identifyAccount(this._clineAuthInfo.userInfo)
					await featureFlagsService.cacheFeatureFlags()
				}

				// Update the state in the webview
				if (controller) {
					await controller.postStateToWebview()
				}
			} catch (error) {
				console.error("Error sending authStatusUpdate event:", error)
				// Remove the subscription if there was an error
				this._activeAuthStatusUpdateSubscriptions.delete([controller, responseStream])
			}
		})

		await Promise.all(promises)
	}
}
