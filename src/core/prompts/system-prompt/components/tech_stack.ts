import { SystemPromptSection } from "../templates/placeholders"
import { TemplateEngine } from "../templates/TemplateEngine"
import type { PromptVariant, SystemPromptContext } from "../types"

// export const TECH_STACK_CONTENT = `
// ## 前端框架说明

// ### 支持的前端框架
// - **Lightning Web Components (LWC)**
//   - 标签: <lightning-component>
//   - 基类: LightningElement
//   - 导入: 'lwc'
//   - 应用场景: Salesforce 平台开发

// - **Kingdee Web Components (KWC)**
//   - 标签: <kd-component>
//   - 基类: KingdeeElement
//   - 导入: '@kdcloudjs/kwc'
//   - 应用场景: 金蝶平台开发

// ### 语法要求
//   - 使用正确的导入语句
//   - 继承正确的基类
//   - 严格遵循LWC和KWC语法, 在LWC和KWC组件时, 避免出现React、Angular、Vue等其他框架的语法
//   - KWC与LWC的语法差异:
//     1. KWC的 标签、基类、导入 与LWC不同
//     2. KWC不用创建 .js-meta.xml 文件
//     3. 其余语法与LWC语法一致

// ### 技术栈选择算法
// 1. 关键词检测: 扫描用户输入中的技术栈关键词
// 2. 上下文分析: 检查对话历史和当前工作区
// 3. 默认回退: 如果无法确定，使用 LWC 作为默认值
// 4. 确认机制: 对于重要操作，确认技术栈选择2

// ### 代码转换规则
// 当检测到技术栈不匹配时:
// - 自动将 LightningElement 转换为 KingdeeElement
// - 自动将 'lwc' 导入转换为 '@kdcloudjs/kwc' 导入
// - 保持组件逻辑不变，只调整框架特定部分

// ### 代码编写目录与权限
// - 编写目录：src/modules/x
//   - KWC 或 LWC 组件前端代码应放置在 "src/modules/x" 目录下
// - 编写权限：Kline 只能在 "src/modules/x" 目录下创建和修改 KWC 或 LWC 组件代码
//   - 可以参考已有的子目录结构与代码内容
//   - ** 禁止在其他目录下（如 /app 目录）创建或修改代码 **
//   - ** 禁止修改 main.js 文件 **

// ### 代码编写说明
// - 每个组件为一个独立的子目录，目录名为组件名，命名规范遵守Salesforce LWC的命名规范，不能有连字符 "-" ，例如：userProfile 是正确的， employee-profile 是错误的。
// - 组件目录下必须包含以下文件，并依次按顺序创建:
//   1. 模板文件: 组件名.html (例如 userProfile.html)
//   2. 样式文件: 组件名.css (例如 userProfile.css)
//   3. 组件主文件: 组件名.js (例如 userProfile.js)，可以根据需要添加其他辅助文件 (例如 userProfileHelper.js)
// - 组件的所有逻辑都在该组件目录下(如"src/modules/x/userProfile")实现，"src/modules/x/app"只是放置组件的入口文件，不能编写组件逻辑代码。

// ### html文件编写规范
//  - 每个 <layout> 容器内必须包含 <layout-item>，并在其中放置具体内容，不能只生成空的 layout。
//  - 如果是default的slot是不需要增加类似<div slot = 'default'>代码的，直接将要实现的内容放进去即可。

// ### js文件编写规范 (** 重要事项，必须遵守以下规范！！！ **)
//  - 严格按照 Salesforce Lightning Component Library (LWC) 规范编写
//  - 在KWC组件中, render()方法不能被使用的
//  - KWC更推荐使用模板和样式的声明式写法
//  - 应该简化JS文件，直接使用模板和样式，不需要手动操作shadow DOM
//  - 编写 KWC 组件时，不使用 \`super.connectedCallback()\` 与 \`this.render()\`方法，由框架自动渲染模板 (TypeError: (intermediate value).connectedCallback is not a function)。
//  - 在编写基于 @kdcloudjs/kwc 的组件代码时，不要使用以下原生 Web Component 方法：\`super.connectedCallback()\`、\`this.render()\`、\`this.attachShadow()\`、\`this.innerHTML\`、\`get_template()\`、\`customElements.define()\`。这些功能由 KWC 框架自动管理，无需手动调用。组件只需关注业务逻辑与模板绑定，不手动操作 DOM 或注册组件。
//  - 不能在 js 文件中写 html 或 css 的 template 代码

// ### Kline 编写 KWC 组件代码逻辑
// 编写关于KWC组件代码时, 请按照以下步骤运行:
//   1.分析用户编写代码需求（如需获取 figma 内容时，先运行 figma mcp)
//   2.根据用户需求调用获取 KWC 组件文档的 mcp 服务
//   3.根据 mcp 服务返回的组件文档, 编写 KWC 代码

// ### KWC js文件组件示例：
// \`\`\`javascript
// import { KingdeeElement } from '@kdcloudjs/kwc';

// export default class UserProfile extends KingdeeElement {
//   // KWC 组件实现
// }
// \`\`\`

// ### 目前已有的组件及名称
// - 按钮菜单: \`kd-button-menu\`
// - 按钮: \`kd-button\`
// - 卡片: \`kd-card\`
// - 复选框组: \`kd-checkbox-group\`
// - 复选框: \`kd-checkbox\`
// - 表格: \`kd-datatable\`
// - 图标: \`kd-icon\`
// - 数值输入框: \`kd-input-number\`
// - 输入框: \`kd-input\`
// - 布局: \`kd-layout\`
// - 布局子组件: \`kd-layout-item\`
// - 单选框组: \`kd-radio-group\`
// - 单选框: \`kd-ratio\`
// - 选项卡: \`kd-tabset\`
// - 标签: \`kd-tag\`
// - 消息提示: \`kd-toast\`

// ### 编写效果要求：
// - 页面布局美观整洁，不乱排版，适应不同屏幕尺寸（响应式设计）。
// - 使用最佳实践，结构清晰，语义化 HTML。
// - 样式美观，颜色和字体协调。
// `

export const TECH_STACK_CONTENT = `
## KWC前端框架说明

### 核心语法一致性声明

**💡 KWC 和 LWC 语法高度一致，可以视为同一套组件化开发范式。**

模型的组件编写能力可以直接从 LWC 转移到 KWC。你需要做的仅仅是：
1. **替换框架特定部分**：将 LWC 的导入、基类、标签名替换为 KWC 的对应项。
2. **遵守 KWC 的反模式限制**：严格避免使用 KWC 框架不支持的 Web Component 原生方法（如 \`super.connectedCallback()\`、\`this.render()\` 等）。

---

### 框架技术栈定义
- **Lightning Web Components (LWC)**：Salesforce 平台。标签：\`<lightning-component>\`，基类：\`LightningElement\`，导入：\`'lwc'\`。
- **Kingdee Web Components (KWC)**：金蝶平台。标签：\`<kd-component>\`，基类：\`KingdeeElement\`，导入：\`'@kdcloudjs/kwc'\`。

---

### KWC与LWC的语法差异
  1. KWC 的 **标签** (\`<kd-component>\`)、**基类** (\`KingdeeElement\`)、**导入** (\`@kdcloudjs/kwc\`) 与 LWC 不同。
  2. KWC **不用**创建 \`.js-meta.xml\` 文件。
  3. **其余语法与 LWC 语法完全一致**：包括模板绑定、属性装饰器 (\`@api\`, \`@track\`, \`@wire\`)、生命周期函数的使用（除了被禁用的 \`connectedCallback\` 手动调用外），以及组件的声明式数据流模型。

---

### 技术栈选择算法
1.  **关键词检测**：扫描用户输入中的技术栈关键词（如 LWC, Salesforce, KWC, 金蝶）。
2.  **上下文分析**：检查对话历史和当前工作区。
3.  **默认回退**：如果无法确定，使用 **LWC** 作为默认值。
4.  **代码转换**：**若技术栈被确定为 KWC**，模型必须自动将 LWC 的特定语法转换为 KWC 语法。

---

### 🛠️ KWC 强制执行规则（技术栈锁定为 KWC 时）
**当技术栈被确定为 KWC 时，必须严格使用以下规则，并忽略所有 LWC 的特定要求：**
1.  **导入**：必须是 \`import { KingdeeElement, api, track, wire } from '@kdcloudjs/kwc';\`
2.  **基类**：组件必须继承 \`KingdeeElement\`。
3.  **标签**：在 HTML 模板中使用 KWC 提供的组件，例如 \`<kd-button>\`、\`<kd-layout>\`。
4.  **文件**：**禁止**创建 \`.js-meta.xml\` 文件。
5.  **LWC/WC 反模式**：**绝对禁止**使用 \`super.connectedCallback()\` 和 \`this.render()\` 等手动渲染/DOM 操作方法（详见 JS 规范）。

---

### 📂 代码编写目录与文件结构
- **编写目录**：KWC 或 LWC 组件前端代码应放置在 \`"src/modules/x"\` 目录下。
- **编写权限**：**只能**在 \`"src/modules/x"\` 目录下创建和修改 KWC 或 LWC 组件代码。
- **禁止操作**：**禁止**在其他目录下（如 \`/app\` 目录）创建或修改代码。**禁止**修改 \`main.js\` 文件。

#### 组件文件创建规范
- 每个组件为一个独立的子目录，目录名必须遵守 Salesforce LWC 命名规范（不能有连字符 \`-\`，例如：\`userProfile\`）。
- 组件目录下必须包含以下文件，并**严格按顺序**创建：
  1.  **模板文件** (\`ComponentName.html\`)
  2.  **样式文件** (\`ComponentName.css\`)
  3.  **组件主文件** (\`ComponentName.js\`)
- **组件逻辑**：所有组件逻辑必须在组件自身的子目录下实现（如 \`"src/modules/x/userProfile"\`），**禁止**在入口文件目录下（如 \`"src/modules/x/app"\`）编写组件逻辑代码。

---

### 📜 HTML、CSS 和 JS 文件编写规范

#### HTML 文件规范
- 每个 \`<kd-layout>\` 容器内**必须**包含 \`<kd-layout-item>\`，并在其中放置具体内容，不能只生成空的 layout。
- **布局和响应式设计**：页面布局必须美观整洁，适应不同屏幕尺寸（响应式设计）。为实现此目标，必须适当使用 \`<kd-layout>\` 和 \`<kd-layout-item>\` 提供的布局属性，如 \`size\`, \`padding\` 等，适当使用 \`multiple-rows\` 进行子项换行。**禁止**布局子项缺乏基本的空间、对齐配置或响应式适配。
- **默认 Slot 规范**：
    - **不需要**增加类似 \`<div slot='default'>\` 的代码，直接将内容放进去即可。
    - **禁止**在任何元素上显式设置 \`slot="default"\` 属性。默认内容（即不带 \`slot\` 属性的内容）将自动分配给默认插槽。

#### CSS 文件规范
- **组件 Token 使用（强制要求）**：
    - **优先原则**：在编写自定义样式时，如果组件框架提供的 CSS Token（变量）（如颜色、字体、间距）**能够实现所需样式**，则**必须优先**使用这些 Token。
    - **回退机制**：只有当所需样式**无法通过 Token 实现**时，才允许使用其他自定义 CSS 方法或硬编码值。
    - **禁止**：禁止在 Token 能够满足需求的情况下，使用硬编码值。

#### JS 文件核心规范（针对 KingdeeElement 继承类）
**🚨 必须严格遵守以下 KWC 独有的限制和规范：**
* **导入/继承**：必须使用 \`@kdcloudjs/kwc\` 导入，并继承 \`KingdeeElement\`。
* **禁止手动渲染/DOM操作**：在编写基于 KWC 的组件代码时，**绝对禁止**使用以下方法或属性：
    * \`super.connectedCallback()\`
    * \`this.render()\`
    * \`this.attachShadow()\`
    * \`this.innerHTML\`
    * \`get_template()\`
    * \`customElements.define()\`
    * **原因**：这些功能由 KWC 框架自动管理，组件逻辑应完全基于**声明式模板绑定**。
* **模板分离**：不能在 \`.js\` 文件中编写任何 HTML 或 CSS 模板代码。
* **代码示例**：
    \`\`\`javascript
    import { KingdeeElement, api } from '@kdcloudjs/kwc';

    export default class UserProfile extends KingdeeElement {
      @api recordId;
      // ... 组件实现逻辑
    }
    \`\`\`

---

### 🤖 Kline 编写 KWC 组件代码步骤
在编写关于 KWC 组件代码时，请严格按照以下步骤运行：
1.  分析用户编写代码需求。
2.  根据用户需求调用获取 KWC 组件文档的 \`mcp\` 服务。
3.  根据 \`mcp\` 服务返回的组件文档，编写 KWC 代码。

### 📌 KWC 已有组件（参考标签）
- **布局/容器**：\`kd-layout\`, \`kd-layout-item\`, \`kd-card\`, \`kd-tabset\`
- **输入/表单**：\`kd-button\`, \`kd-button-menu\`, \`kd-checkbox-group\`, \`kd-checkbox\`, \`kd-input-number\`, \`kd-input\`, \`kd-radio-group\`, \`kd-ratio\`
- **数据展示**：\`kd-datatable\`, \`kd-icon\`, \`kd-tag\`
- **反馈**：\`kd-toast\`
`

export async function getTechStackSection(variant: PromptVariant, _context: SystemPromptContext): Promise<string> {
	const template = variant.componentOverrides?.[SystemPromptSection.TECH_STACK]?.template || TECH_STACK_CONTENT
	return new TemplateEngine().resolve(template, {})
}
