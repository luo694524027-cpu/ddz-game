# 微信小程序代码上传密钥配置

## 获取密钥文件

1. 登录微信公众平台：https://mp.weixin.qq.com
2. 进入：开发 → 开发管理 → 开发设置
3. 找到「小程序代码上传」部分
4. 点击「生成」按钮，下载密钥文件
5. 文件名格式：`private.wx41bb89ff2ebbd708.key`

## 配置步骤

### 方式一：复制文件内容（推荐）

1. 打开下载的 `private.wx41bb89ff2ebbd708.key` 文件
2. 复制全部内容
3. 粘贴到项目的 `key/private.appid.key` 文件中
4. 保存文件

### 方式二：替换文件

```bash
# 在项目根目录执行
cp ~/Downloads/private.wx41bb89ff2ebbd708.key key/private.appid.key
```

## 使用方法

配置好密钥后，可以使用以下命令上传代码：

```bash
# 上传开发版本
pnpm taro build --type weapp --upload

# 上传并设置为体验版
pnpm taro build --type weapp --upload --preview

# 查看上传帮助
pnpm taro build --type weapp --upload --help
```

## 注意事项

⚠️ **安全警告**：
- 密钥文件是敏感信息，**绝对不要**提交到 Git 仓库
- 已在 `.gitignore` 中配置忽略 `key/private.appid.key`
- 不要将密钥内容分享给他人

⚠️ **IP白名单**：
- 需要在微信公众平台配置上传代码的 IP 白名单
- 开发管理 → 开发设置 → 小程序代码上传 → IP白名单
- 添加您的服务器 IP 地址

## 配置验证

检查环境变量是否配置正确：

```bash
# 查看 AppID 是否配置
cat .env.local | grep TARO_APP_WEAPP_APPID
# 应输出：TARO_APP_WEAPP_APPID=wx41bb89ff2ebbd708

# 查看密钥文件是否存在
ls -lh key/private.appid.key
```

## 故障排查

### 错误：privateKeyPath is not exists
- 检查 `key/private.appid.key` 文件是否存在
- 确认文件内容不为空

### 错误：invalid appid
- 检查 `.env.local` 中的 `TARO_APP_WEAPP_APPID` 是否正确
- 确认 AppID 与密钥文件匹配

### 错误：ip not in whitelist
- 需要在微信公众平台添加当前服务器 IP 到白名单
- 可以通过 `curl ifconfig.me` 查看当前 IP

## 相关链接

- [微信小程序 CI 文档](https://developers.weixin.qq.com/miniprogram/dev/devtools/ci.html)
- [Taro CI 插件文档](https://taro-docs.jd.com/docs/next/plugin)
