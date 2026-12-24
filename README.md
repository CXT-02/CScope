# CSCOPE · 计算机微观仿真实验室

2026 传智杯国赛版 · [项目仓库](https://github.com/CXT-02/CScope) · 2026-12-25

学生可以改变参数、暂停计算、预测下一步，也可以把错题中的输入带到实验里，沿着原来的计算过程查错。当前版本包含 6 个课程领域、25 个交互实验、315 道可组卷练习，其中 12 道支持参数带入。练习含专题题和改编题，不能视作完整历年原卷。

## 10 分钟极速复现指南

建议用 1 分钟核对环境、4 分钟安装依赖、1 分钟启动、4 分钟完成下方体验。这是已有 Node.js 且可连接软件源时的目标，实际耗时受网络和缓存影响。可选 Python 环境和模型权重不计入基础体验。

在 PowerShell 中用 node -v 和 npm.cmd -v 检查版本。前端依赖见 [package.json](frontend/package.json) 和 [锁文件](frontend/package-lock.json)，可选后端见 [requirements.txt](backend/requirements.txt)。环境模板为 [.env.example](.env.example)，启动器不会自动读取该文件。

### 三步体验

1. 解压到可写目录，在含有 frontend 的项目根目录打开 PowerShell。安装 Node.js 22 或 24 及 npm。首次安装需要访问 npm 软件源。
2. 运行下列命令。打开终端显示的本机地址，通常为 http://127.0.0.1:5173/ 。Windows 安装完依赖后也可双击“一键启动.cmd”，结束时用“一键停止.cmd”。直接用 npm 启动时按 Ctrl+C 停止。

```powershell
npm.cmd ci --prefix frontend
npm.cmd run dev --prefix frontend
```

3. 选择账号登录，内置演示账号为“小明同学”，密码为 123456。用右上角菜单切换到苍林护眼。数据保存在本机浏览器，建议用独立浏览器配置体验。演示账号仅供本地试用，请勿使用真实个人密码。

## 建议操作

- 在微观仿真工坊打开卷积实验。固定竖直边缘输入，切换卷积核方向，比较特征图。
- 登录后访问 http://127.0.0.1:5173/#/exam?retry=q-tree-01 。选错后交卷，带入参数，观察后序遍历，再返回原题作答。
- 在 TCP 实验预测第三次握手的确认号。错选 500 后回控制台，以 501 重答。向私教追问“为什么不能两次？”前先问“TCP 为什么需要三次握手？”。

## 验证和可选功能

```powershell
npm.cmd test --prefix frontend
npm.cmd run build --prefix frontend
```

前端基础演示无需配置模型密钥。真实模型注意力计算需要独立的 Python 服务及权重，在线私教依赖用户自行配置的服务。

## AI 协作与演进记录

| 核心功能 | 实际反馈 | 问答整理与修正提交 |
|---|---|---|
| 私教推荐 | 询问银行家算法却推荐了二叉树 | [两轮问答](docs/ai-history/review-1.md) · db19019 |
| 社区讨论 | 展开评论后头像覆盖正文 | [两轮问答](docs/ai-history/review-2.md) · 3efb9ac |
| 登录首页 | 整体换色、居中展示和去掉提示条 | [三轮问答](docs/ai-history/review-3.md) · 1450339 |

[国赛私教反例与测试记录](docs/ai-history/2026-12-24-tutor.md) 中的测试输入与实际用户反馈分开记录。以 git show 加提交号查看代码变更。最初的 4248a4b 仅包含架构约定与忽略规则，后续依次加入服务、测试和界面。

## 复现范围

2026-12-25，Windows 上使用 Node.js 24.16.0 和 npm 11.13.0，从本机缓存安装 67 个包。解压副本的 64 项测试通过，生产构建成功。默认端口已占用，改用 43128 验证首页和应用组件均返回 HTTP 200。没有重新验证在线模型或全新机器下载速度。如需替换端口，可执行 npm.cmd run dev --prefix frontend -- --port 43128。使用终端实际地址进行体验。

[启动说明](docs/national/启动说明.md) · [架构说明](docs/national/ARCHITECTURE.md) · [国赛演进](docs/national/国赛演进.md) · [摄影来源](frontend/src/covers/SOURCES.md)

## 资料与使用范围

练习中的原题及第三方素材权利归原权利人，供学习、研究与竞赛评审使用。
