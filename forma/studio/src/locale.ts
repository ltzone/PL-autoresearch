import type { Branch, Message, Spec } from './model.ts'
import { createContext, useContext } from 'react'

export type Locale = 'zh' | 'en'
export const Language = createContext<Locale>('en')

const zh = {
  'Preparing the project overview and first question…': '正在整理项目概述并准备首个设计问题…',
  'Project name': '项目名称',
  'Initial design goal': '初始设计目标',
  'What should the design make possible? Give an example or a property you want to preserve.':
    '希望这个设计能表达什么？可以举一个例子，或写下希望保留的性质。',
  'Existing specification': '已有规格文档',
  Optional: '选填',
  'Choose or drop a file': '选择或拖入文件',
  'Choose only one specification.': '请一次只选择一份规格文档。',
  'Remove file': '移除文件',
  'Choose a file up to 96 KB.': '文件大小不能超过 96 KB。',
  'Choose a non-empty UTF-8 file in one of the supported formats.':
    '请使用支持的文件格式，文件应为非空的 UTF-8 文本。',
  Dismiss: '忽略',
  'The model will use your goal and optional file to draft a project overview and start the discussion. Your original input stays in v1.':
    '模型将根据目标和附件整理项目概述，发起第一轮讨论。v1 保留你的原始输入。',
  'Local mode saves your goal and file in this browser. Sign in before creating a project for a model-generated overview and first reply.':
    '本地模式仅在浏览器内保存目标和附件。如需模型整理项目概述并发起讨论，请先登录再新建项目。',
  'Create and start discussion': '创建并开始讨论',
  'Create locally': '在本地创建',
  Close: '关闭',
  'Use Edit to write this section.': '点击「编辑」撰写本节。',
  'Edited specification': '修改规格文档',
  Title: '标题',
  'Rule · premise on line 1, conclusion below': '推理规则 · 第一行写前提，下方写结论',
  Section: '章节',
  Remove: '移除',
  'Block title': '区块标题',
  Name: '名称',
  'Unicode text': '输入 Unicode 文本',
  Rule: '规则',
  'Version note': '版本说明',
  'Summarize this change': '简述本次修改',
  'Save new version': '保存新版本',
  'Changed in another tab. Export this branch if needed, then reload.':
    '另一标签页已修改工作区。请先导出需要保留的分支，再刷新页面。',
  'Storage unavailable. Export to keep your work.': '本地存储不可用，请导出以保留工作。',
  'Remove quote': '移除引用',
  'Add a question or design note…': '提出问题或记录设计想法…',
  'Add a layout or notation note…': '记录排版或记号方面的意见…',
  'Add an existing model response': '添加已有的模型回复',
  'Paste reply': '粘贴回复',
  'Formatting notes only': '仅记录排版意见',
  'Local only': '仅存本地',
  'Save theory note': '保存理论讨论',
  'Save format note': '保存排版意见',
  You: '你',
  'Pasted reply': '粘贴的回复',
  Example: '示例',
  'Paper proof': '纸面推导',
  Branch: '分支',
  'Copy message': '复制消息',
  'Message copied': '已复制消息',
  'Copy unavailable. Select text to copy.': '无法自动复制，请选中文本后手动复制。',
  'New research project': '新建研究项目',
  'Rename branch': '重命名分支',
  'Branch from v': '新建分支，起点为 v',
  'Copy the discussion and specification up to this point. Pending requests and unsent drafts stay on the original branch.':
    '将复制截至此处的讨论和规格文档。待处理的验证请求和未发送的草稿仍保留在原分支。',
  'e.g. Recursive subtyping': '例如，递归类型的子类型关系',
  Rename: '重命名',
  Create: '创建',
  'Edit specification': '编辑规格文档',
  'Paste a model response': '粘贴模型回复',
  'Record a response from another tool alongside your notes. It will be marked as pasted.':
    '将其他工具的回复加入讨论。消息会标记为「粘贴的回复」。',
  'Paste the reply here…': '在此粘贴回复…',
  'Add reply': '添加回复',
  'Lean verification': 'Lean 验证',
  'Astra paper proof': 'Astra 纸面推导',
  'Prepare a request with this message and its exact specification. Workers are offline in this preview. No proof will run.':
    '请求将包含这条消息及其对应版本的规格文档。预览版尚未接入验证服务，保存后不会执行证明。',
  'Claim or question': '命题或问题',
  'Save request': '保存请求',
  'Specification history': '文档历史',
  'Verification requests': '验证请求',
  'Saved on this device. Export a request to review it elsewhere. No verification service is connected.':
    '请求保存在本机，可导出后在其他环境中验证。当前尚未连接验证服务。',
  'Choose Paper proof or Lean below a research reply to prepare a request.':
    '点击研究回复下方的「纸面推导」或「Lean」即可准备请求。',
  'Not run': '未运行',
  'Earlier version · not run': '旧版本 · 未运行',
  'Export JSON': '导出 JSON',
  'Anchored comments': '文档批注',
  'Select text inside a section or rule and choose Theory or Formatting.':
    '在章节或规则中选中文字，然后选择「理论」或「排版」。',
  Theory: '理论',
  Formatting: '排版',
  'Compare v': '比较 v',
  'Open earlier version': '查看上一版本',
  'Forma · PL Theory Studio': 'Forma · 程序设计语言理论工作台',
  'This frontend preview works locally in this browser. The initial discussion is illustrative. New notes, pasted replies, comments and specification changes stay in browser storage. No model or Lean service is connected.':
    '此预览版在本地浏览器中运行，初始讨论为示例。笔记、粘贴的回复、批注和文档修改均保存在浏览器中，尚未连接模型或 Lean 服务。',
  'Select text in the paper to attach a comment. Fork from a reply to try another design, or save a fresh version with Edit. Use Export to keep a copy of this branch without unsent drafts.':
    '选中文档中的文字即可添加批注。你可以从任意回复创建分支，也可以通过「编辑」保存新版本。「导出」会保存当前分支的副本，不含未发送的草稿。',
  'Anyone sharing this browser profile can read the workspace. Avoid confidential material on shared devices. Clearing site data removes local work.':
    '使用同一浏览器配置的其他人也能看到工作区。请勿在共用设备上输入机密内容。清除网站数据会移除本地记录。',
  'Toggle sidebar': '显示或隐藏侧栏',
  Workspace: '工作区',
  Preview: '预览版',
  'Not saved': '未保存',
  'Saved locally': '已保存至本地',
  Export: '导出',
  'Toggle specification': '显示或隐藏规格文档',
  Branches: '分支',
  Discussion: '讨论',
  'Spec & notes': '文档与批注',
  'New project': '新建项目',
  'Research tree': '研究分支',
  'New branch': '新建分支',
  Verification: '验证请求',
  'About this preview': '关于预览版',
  'Theory discussion': '理论讨论',
  'Branch from here': '从这里创建分支',
  'Illustrative discussion': '示例讨论',
  'Start with a question or paste a model reply. This preview saves your notes locally and does not generate replies.':
    '输入一个问题，或粘贴模型回复。预览版仅在本地保存笔记，不会自动生成回复。',
  'Resize specification': '调整文档宽度',
  Specification: '规格文档',
  'Version history': '版本历史',
  'Compare versions': '比较版本',
  Edit: '编辑',
  Document: '文档',
  'Viewing v': '正在查看 v',
  'Restore v': '恢复 v',
  'Restore as new': '恢复为新版本',
  Latest: '最新版本',
  'Dismiss selection': '取消选择',
  'Working draft': '草稿',
  'Select text in the document to comment': '选中文档中的文字即可批注',
  'Decrease font size': '减小文档字号',
  'Increase font size': '增大文档字号',
  Compact: '紧凑行距',
  'Relax spacing': '宽松行距',
  'Hide rule names': '隐藏规则名',
  'Show rule names': '显示规则名',
  'Initial specification': '初始版本',
  'Research question': '研究问题',
  'Font settings': '字体设置',
  'Text size': '全局字号',
  'Decrease text size': '减小全局字号',
  'Increase text size': '增大全局字号',
  'Reading font': '讨论与文档字体',
  Default: '默认',
  'Sans serif': '无衬线',
  Serif: '衬线',
  Monospace: '等宽',
  'Reset fonts': '恢复默认字体',
  'Settings apply to all projects on this device.': '设置适用于本机的所有项目。',
} as const

export function useText() {
  const language = useContext(Language)
  return (text: keyof typeof zh): string => (language === 'zh' ? zh[text] : text)
}

// The built-in examples have fixed timestamps. Never translate edits or user messages.
const exampleMessages: Record<string, string> = {
  '2026-01-15T09:14:00Z': 'U-MergeL 和 U-MergeR 还需要 <:₁ 吗？普通的子类型关系够用吗？',
  '2026-01-15T09:16:00Z':
    '转发时，需要判断整个分支能否支持目标类型 R。普通的子类型关系恰好表达了这个要求。\n\n若 A 的某个分量 M 满足 M <: R，由 A <: M 和传递性可得\n\nA <:₁ R   ⟹   A <: R\n\n反向蕴含未必成立。A 的多个分量可能共同支持 R，此时新规则可能会改变分支选择。',
  '2026-01-15T09:17:00Z': '接受这项修改前还要检查什么？',
  '2026-01-15T09:18:00Z':
    '选一个只有在放宽条件后才符合要求的合并项，比较两条求值路径。转发与联合展开会强制求值不同的子项吗？\n\n我已在修订后的规格文档中把它标为待证问题。',
  '2026-01-15T09:19:00Z': '如果始终同时展开两个分支，会发生什么？',
}
const exampleNames: Record<string, string> = {
  'Lazy views': '惰性视图',
  'Single-owner dispatch': '单分支分派',
  'Joint opening': '联合展开',
}
const sections: Record<string, [string, string]> = {
  overview: [
    '概述',
    '惰性视图将递归值的适配推迟到消去操作需要它时。我们关注合并项在什么条件下可以把这个操作转发给单个分支。',
  ],
  dispatch: ['分派顺序', '两个分支都满足条件时，优先选择左分支。若两者都不满足条件，则联合展开合并值。'],
  claim: ['待证问题', '对放宽条件后新增的所有输入，转发与联合展开的可观察结果是否一致？'],
}
export function localizedExamples(lang: Locale) {
  return {
    name: (b: Branch) =>
      lang === 'zh' && b.sample && !b.customName && Object.hasOwn(exampleNames, b.name)
        ? exampleNames[b.name]
        : b.name,
    body: (m: Message) => (lang === 'zh' && m.sample ? (exampleMessages[m.at] ?? m.body) : m.body),
    spec: (s: Spec): Spec => {
      if (lang !== 'zh' || !['2026-01-15T09:00:00Z', '2026-01-15T09:18:00Z'].includes(s.at)) return s
      return {
        ...s,
        title: '递归展开',
        change: s.change === 'Single-owner dispatch' ? '单分支分派' : '使用普通子类型关系',
        blocks: s.blocks.map((b) =>
          sections[b.id] ? { ...b, name: sections[b.id][0], text: sections[b.id][1] } : b,
        ),
      }
    },
  }
}
