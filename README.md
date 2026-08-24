# LIFE / SIDE

工作之外的生活规划与积分奖励系统。记录健身、游泳、篮球、唱歌等活动，管理周计划、日历、积分与奖励兑换。

## 本地运行

```bash
npm install
npm run dev
```

打开 <http://localhost:3001>。未设置数据库时，页面仍会使用浏览器本地缓存保存数据。

## 部署到 Vercel

1. 将项目推送到 GitHub、GitLab 或 Bitbucket。
2. 在 Vercel 导入仓库，框架选择 **Next.js**。
3. 在 Vercel Marketplace 安装 **Neon** 或 **Supabase** 数据库集成。
4. 确认项目环境变量中存在 `DATABASE_URL`。
5. 新增 `LIFE_OWNER_ID`，值设置为一段随机字符串。
6. 重新部署。

数据库表会在第一次调用 API 时自动创建，无需手动执行迁移。

## 环境变量

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
LIFE_OWNER_ID=YOUR_PRIVATE_OWNER_ID
```

当前站点按个人单用户模式保存数据。如需公开分享给多人使用，应在发布前增加登录鉴权并按用户 ID 隔离数据。
