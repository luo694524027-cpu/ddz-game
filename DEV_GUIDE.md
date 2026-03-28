# 趣味斗地主 - 开发测试指南

## 📱 当前环境

| 项目 | 地址 |
|------|------|
| 后端 API | http://49.235.143.175:3000 |
| H5 前端 | http://localhost:5000 |
| 小程序 AppID | wx41bb89ff2ebbd708 |

---

## 🚀 快速开始

### 方式一：H5 开发（推荐新手）

1. **打开浏览器访问**
   ```
   http://localhost:5000
   ```

2. **测试登录**
   - 点击「微信一键登录」
   - H5 环境会自动使用模拟 code
   - 登录成功后跳转到大厅

3. **测试房间**
   - 点击「快速开始」创建房间
   - 查看房间列表

### 方式二：微信开发者工具

1. **打开微信开发者工具**
   - 导入项目目录：`/workspace/projects/dist-weapp`
   - AppID：`wx41bb89ff2ebbd708`

2. **关闭域名校验**
   ```
   详情 → 本地设置 → 勾选「不校验合法域名」
   ```

3. **编译运行**
   - 点击「编译」按钮
   - 预览小程序效果

---

## 🌐 API 接口列表

### 认证接口

```bash
# 登录
POST http://49.235.143.175:3000/api/auth/login
Content-Type: application/json

{
  "code": "微信登录凭证"
}
```

### 房间接口

```bash
# 获取房间列表
GET http://49.235.143.175:3000/api/rooms

# 创建房间
POST http://49.235.143.175:3000/api/rooms
Content-Type: application/json

{
  "creatorId": 1,
  "baseBeans": 100
}

# 加入房间
POST http://49.235.143.175:3000/api/rooms/:id/join
Content-Type: application/json

{
  "userId": 1
}

# 离开房间
POST http://49.235.143.175:3000/api/rooms/:id/leave
Content-Type: application/json

{
  "userId": 1
}
```

---

## 🧪 测试命令

```bash
# 测试后端连通性
curl http://49.235.143.175:3000/api/hello

# 测试登录
curl -X POST http://49.235.143.175:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"code":"test123"}'

# 获取房间列表
curl http://49.235.143.175:3000/api/rooms

# 创建房间
curl -X POST http://49.235.143.175:3000/api/rooms \
  -H "Content-Type: application/json" \
  -d '{"creatorId":1,"baseBeans":100}'
```

---

## 📋 开发注意事项

### H5 开发

1. **Taro.login 不可用**
   - H5 环境无法调用微信登录 API
   - 代码已自动使用模拟 code
   - 可以正常测试后端登录流程

2. **跨域问题**
   - 开发环境已配置 Vite proxy
   - 请求会自动代理到后端

### 小程序开发

1. **域名校验**
   - 开发阶段必须关闭域名校验
   - 路径：详情 → 本地设置 → 不校验合法域名

2. **真机调试**
   - 需要手机和电脑在同一局域网
   - 或使用腾讯云服务器的公网 IP

---

## 🔧 常见问题

### Q1: 登录失败怎么办？

**检查步骤：**
1. 确认后端服务正常运行
   ```bash
   curl http://49.235.143.175:3000/api/hello
   ```
2. 检查浏览器控制台是否有错误
3. 检查网络请求是否发出

### Q2: 房间列表为空？

这是正常的，数据库还没有房间数据。点击「快速开始」创建房间即可。

### Q3: H5 页面白屏？

1. 检查控制台错误
2. 确认热更新服务正在运行
   ```bash
   # 查看服务日志
   tail -50 /tmp/coze-logs/dev.log
   ```

### Q4: 小程序无法连接后端？

1. 确认已关闭「不校验合法域名」选项
2. 检查网络连接
3. 确认后端服务运行正常

---

## 🎮 下一步

1. **开发功能**：继续完善游戏逻辑
2. **购买域名**：购买 `ddzgame123.xyz` 并配置 HTTPS
3. **正式上线**：配置微信公众平台服务器域名