# CSCOPE 系统架构

| 层次 | 入口文件 | 职责 |
|---|---|---|
| 页面和路由 | frontend/src/components/App.jsx | 切换课程、实验、测评及复习，解析题目来源 |
| 课程与实验 | frontend/src/lib/experimentRegistry.js | 定义课程及实验标识，供入口和跳转共用 |
| 组卷与回练 | frontend/src/lib/examRegistry.js | 维护可抽题集合，校验题号和实验标识，生成预设与复习建议 |
| 预测记录 | frontend/src/lib/predictionReview.js | 按账号区分四项实验的预测错误，保留情境与答题次数 |
| 计算机私教 | frontend/src/lib/aiTutorService.js | 内置知识回答、追问解析与可选在线回答 |
| 注意力计算 | frontend/src/lib/attentionService.js、backend/app/main.py | 浏览器请求经 Vite 代理转发到本地 FastAPI 服务 |

## 题目如何回到实验

测评从 practiceQuestions 抽题。questionPreset 先检查输入表，再核对题号及实验，两者一致才带入配置。普通知识点关联和携带参数是两种能力。315 道可抽题中有 12 道具备预设。

## 预测和试卷为何分开保存

预测错误可能依赖报文是否丢失、流水线前递是否启用等条件。预测队列独立保存实验、上下文、问题、选项与解释。试卷重测则使用原题编号。两类记录均面向本机演示，浏览器存储不能提供服务器级身份认证或跨设备同步。

## 验证位置

frontend/tests 下的 learning.test.mjs、experiments.test.mjs、reviewFlow.test.mjs 分别覆盖学习逻辑、实验计算和复习组件交互。测试通过不代表所有浏览器、第三方模型和界面组合均已实测。
