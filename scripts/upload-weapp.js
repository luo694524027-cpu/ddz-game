#!/usr/bin/env node

/**
 * 微信小程序代码上传脚本
 * 使用 miniprogram-ci 上传代码到微信后台
 */

const path = require('path')
const fs = require('fs')

// 加载环境变量
require('dotenv').config({ path: path.join(__dirname, '../.env.local') })

const ci = require('miniprogram-ci')

// 从环境变量读取配置
const APPID = process.env.TARO_APP_WEAPP_APPID
const PRIVATE_KEY_PATH = path.join(__dirname, '../key/private.appid.key')
const PROJECT_PATH = path.join(__dirname, '../dist-weapp')

// 从命令行参数读取版本号和描述
const version = process.argv[2] || '1.0.0'
const desc = process.argv[3] || '代码上传'

console.log('='.repeat(50))
console.log('微信小程序代码上传')
console.log('='.repeat(50))
console.log('AppID:', APPID)
console.log('版本号:', version)
console.log('描述:', desc)
console.log('项目路径:', PROJECT_PATH)
console.log('密钥路径:', PRIVATE_KEY_PATH)
console.log('='.repeat(50))

// 验证配置
if (!APPID) {
  console.error('❌ 错误: 未配置 TARO_APP_WEAPP_APPID')
  process.exit(1)
}

if (!fs.existsSync(PRIVATE_KEY_PATH)) {
  console.error('❌ 错误: 密钥文件不存在:', PRIVATE_KEY_PATH)
  process.exit(1)
}

if (!fs.existsSync(PROJECT_PATH)) {
  console.error('❌ 错误: 项目路径不存在:', PROJECT_PATH)
  process.exit(1)
}

const privateKey = fs.readFileSync(PRIVATE_KEY_PATH, 'utf-8')
if (!privateKey || privateKey.trim().length === 0) {
  console.error('❌ 错误: 密钥文件内容为空')
  process.exit(1)
}

console.log('✅ 配置验证通过')

// 创建项目实例
const project = new ci.Project({
  appid: APPID,
  type: 'miniProgram', // 指定为小程序，而非小游戏
  projectPath: PROJECT_PATH,
  privateKeyPath: PRIVATE_KEY_PATH,
  ignores: ['node_modules/**/*'],
})

// 上传代码
ci.upload({
  project,
  version,
  desc,
  setting: {
    es6: true,
    es7: true,
    minify: true,
    codeProtect: false,
    minifyWxml: true,
    minifyWxss: true,
    minifyJs: true,
    autoPrefixWxss: true,
  },
  onProgressUpdate: (progress) => {
    console.log(`进度: ${progress._status || '处理中'}`)
  },
  robot: 1, // 使用机器人1号
})
  .then((res) => {
    console.log('\n' + '='.repeat(50))
    console.log('✅ 上传成功！')
    console.log('='.repeat(50))
    console.log('版本号:', version)
    console.log('描述:', desc)
    console.log('\n📱 请在微信公众平台查看并提交审核：')
    console.log('https://mp.weixin.qq.com')
    console.log('路径：管理 → 版本管理 → 开发版本')
    console.log('='.repeat(50))
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n' + '='.repeat(50))
    console.error('❌ 上传失败')
    console.error('='.repeat(50))
    console.error('错误信息:', error.message)
    
    if (error.message.includes('ip not in whitelist')) {
      console.error('\n⚠️  IP白名单问题：')
      console.error('请在微信公众平台添加当前服务器IP到白名单：')
      console.error('开发 → 开发管理 → 开发设置 → 小程序代码上传 → IP白名单')
      console.error('当前服务器IP:', require('child_process').execSync('curl -s ifconfig.me').toString().trim())
    } else if (error.message.includes('invalid appid')) {
      console.error('\n⚠️  AppID问题：')
      console.error('请检查 .env.local 中的 TARO_APP_WEAPP_APPID 是否正确')
    } else if (error.message.includes('privateKey')) {
      console.error('\n⚠️  密钥问题：')
      console.error('请检查密钥文件是否正确配置')
    }
    
    console.error('='.repeat(50))
    process.exit(1)
  })
