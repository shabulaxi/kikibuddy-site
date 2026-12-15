# KikiBuddy · 宠物护理

一个以视频和安静日常护理为主题的中英双语展示网站，使用原生 HTML、CSS 和 JavaScript。浏览器端无需框架。服务端使用 Node.js、SQLite 和 Nodemailer。

线上地址：[KikiBuddy 奇奇伙伴](https://kikibuddy.netlify.app/)。

## 本地商店
使用 Node.js 24，首次运行 `npm install`。双击「启动商店.cmd」并打开 http://localhost:5186/ 。也可以从项目目录运行 `npm run dev`，使用终端显示的网址。

使用用户名、手机号或邮箱任选一种作为账号，首次注册后用同一账号加密码登录。手机号作为账号标识，无短信验证。会员中心提供图片选购、购物袋和模拟订单。

管理员先注册，再在服务器本机双击「开通管理员.cmd」输入注册账号。进入 /admin.html 管理商品、库存、订单查询、咨询和评价审核。商品数据和上传图片保存在与 shop.sqlite 同目录的 products.sqlite。原始商品初始库存各 100 件，按演示需要在后台调整。整站访问控制依赖 Node 服务，不能只上传 dist。商品与套装标明模拟价格，所有付款均为演示。商品视频画面可打开详情，角落播放键控制视频。订阅、购买咨询、评价投稿和模拟订单均写入 SQLite。数据库保存在 `.local/shop.sqlite`，与网页目录分开；备份时请先关闭服务，备份整个 `.local` 目录。

## 邮箱通知
通知收件人为 2559972398@qq.com。在 QQ 邮箱中开启 SMTP 并生成授权码，双击「配置QQ邮箱.cmd」并按提示在本机输入。向导会向本人邮箱试发一封邮件，成功后保存配置，商店自动读取。也可以将 `.env.example` 复制为 `.env`，只在本机填写 `SMTP_PASS`，然后重启。使用其他发信账户时也要设置 SMTP_HOST、SMTP_PORT 和 SMTP_USER。邮箱授权码只用于服务器发信，请勿放入前端或提交到 Git。

订阅、咨询、待审评价和模拟订单均会生成一条商家通知。邮件和业务记录在同一个数据库事务中保存。队列会在服务运行期间投递，无授权码时保留待发，发送失败后重试。sent 表示 SMTP 服务器已接受邮件。订阅保存邮箱并通知商家，群发营销邮件需要单独运营。

## 部署
运行 `npm run build` 更新 dist，再以 `npm run preview` 启动带 API 的生产目录预览。完整商店需要常驻 Node 进程和可持久写入的磁盘；原 Netlify 静态部署仅托管页面。部署到 Node 主机时，设置 KIKI_DATABASE 为持久卷路径、KIKI_HOST 为监听地址，用 HTTPS 反向代理访问并设置 KIKI_HTTPS=1。

## 修改网站

- `src/index.html`：页面结构、标题和静态内容。
- `src/main.js`：首页中英文字典、视频映射与播放控制。
- `src/data/products.js`：五款真实产品的双语详情、规格、卖点和价格字段。确认售价后在此填写 `price`；填写 `buyUrl` 后购买按钮自动启用。香波净含量、喷雾用途等尚未确认的信息目前省略。
- `src/data/bundles.js`：两组护理套装的商品清单、价格和购买链接。
- `src/data/reviews.js`：真实评价数据；当前为空，收到真实评分与评价后再添加。
- `src/data/policies.js`：四页中英双语政策文案，按原稿保留待填写的方括号占位符。
- `src/pages.js` / `src/store-ui.js`：共享页眉页脚、购买状态、商品卡片、评价和详情／政策页面。
- `src/styles.css`：桌面与手机样式。
- `public/assets/`：压缩后的 WebP 海报。
- `public/fonts/`：本地字体和 OFL 许可，中文标题使用 Noto Serif SC，英文标题使用 Cormorant Garamond，正文使用 Noto Sans SC。
- `public/video/`：短片与产品循环素材。
- `scripts/`：本地服务、静态构建与静态详情／政策页面生成。

修改代码后刷新本地页面即可查看；发布前重新执行 `npm run build`。添加新图片后请使用新文件名，确保与内容对应的缓存不会显示旧图。

字号和区块留白统一在 `src/styles.css` 的 `--fs-*` 和 `--space-section` 变量中设置。页面使用本地字体，无需访问外部字体服务；系统字体栈也提供后备显示。

2026-11-18 的排版整改沿用现有图片与视频，五款护理产品均提供暂停和继续播放按钮。首屏提前加载与品牌故事相同的海报，其他图片继续按视口延迟加载。

## 视频与手机加载

全站共 25 个视频位，可见面积达到 30% 后才播放，全站最多同时播放两条。产品卡片桌面悬停播放，手机点按切换；离开视口暂停。手机首屏等待点击，省流量模式不自动播放，系统减少动效时显示海报。

海报接近视口才加载，首屏不等待整站图片下载。23 张海报合计约 0.97 MB，手机首屏海报约 26 KB。首屏使用 12 秒短循环，全宽影像带使用 18 秒短片，均优先尝试 WebM，再使用 MP4。仓库不包含本地 75 秒完整版。

八款概念产品使用其产品图片制作轻微推近动效，五款护理产品使用独立的特写与使用镜头。详情见 [素材说明](docs/media.md)。

## 验证

首次运行请安装 npm 依赖。运行自动化检查时安装测试依赖与 Chromium：

```sh
npm ci
npx playwright install chromium
npm run build
npm test
```

如果本机已有 Google Chrome，可设置 `KIKI_BROWSER_CHANNEL=chrome` 使用它运行测试。持续集成使用 Chromium，覆盖视频播放限制、手机点播、减少动效、海报延迟加载、媒体失败回退及视频分段响应。

## 商店页面数据

详情页路径为 `/product/<slug>`，政策页为 `/policies/privacy`、`/policies/returns`、`/policies/shipping` 和 `/policies/terms`。本地预览与静态构建均生成这些直达页面。

模拟价格在 `src/data/demo-prices.js`。公开评价只展示已核实内容，访客提交的评价保存为待审。政策条款的经营信息按实际情况补齐。

代码采用 [MIT](LICENSE) 许可证；品牌、产品文案与图片视频素材的许可范围见 [NOTICE](NOTICE.md)。
