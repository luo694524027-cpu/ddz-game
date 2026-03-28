import { View, Text, Image } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import type { FC } from 'react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Network } from '@/network'

const LoginPage: FC = () => {
  const [loading, setLoading] = useState(false)

  useLoad(() => {
    console.log('Login page loaded.')
  })

  const handleWeChatLogin = async () => {
    setLoading(true)
    try {
      let code = ''
      
      // 判断平台：小程序用 Taro.login，H5 用模拟 code
      if (Taro.getEnv() === Taro.ENV_TYPE.WEAPP) {
        const res = await Taro.login()
        code = res.code
      } else {
        // H5 开发环境使用模拟 code
        code = `h5_dev_${Date.now()}`
        console.log('H5 开发环境，使用模拟 code:', code)
      }
      
      console.log('登录 code:', code)
      
      // 调用后端登录接口
      const res = await Network.request({
        url: '/api/auth/login',
        method: 'POST',
        data: { code }
      })
      
      console.log('登录响应:', res.data)
      
      if (res.data?.code === 200 && res.data?.data) {
        const { token, userInfo } = res.data.data
        
        // 保存登录信息
        Taro.setStorageSync('token', token)
        Taro.setStorageSync('userInfo', userInfo)
        
        Taro.showToast({
          title: '登录成功',
          icon: 'success'
        })
        
        // 跳转到大厅
        setTimeout(() => {
          Taro.switchTab({ url: '/pages/lobby/index' })
        }, 500)
      } else {
        throw new Error(res.data?.message || '登录失败')
      }
    } catch (error) {
      console.error('登录失败:', error)
      Taro.showToast({
        title: error.message || '登录失败',
        icon: 'error'
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <View className="min-h-screen flex flex-col items-center justify-center p-4 bg-gradient-to-b from-green-600 to-green-700">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <View className="flex justify-center mb-4">
            <Image 
              src="https://coze-coding-project.tos.coze.site/coze_storage_7622185992857911305/image/generate_image_651312ae-6d1c-4100-a568-fc6ccc33d03b.jpeg"
              className="w-24 h-24 rounded-full shadow-lg"
              mode="aspectFill"
            />
          </View>
          <CardTitle className="text-2xl text-green-600">趣味斗地主</CardTitle>
          <CardDescription>欢乐对战，趣味无穷</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <View className="text-center mb-6">
            <Text className="block text-sm text-gray-500">
              微信一键登录，即刻开始游戏
            </Text>
          </View>
          
          <Button
            className="w-full bg-green-600 hover:bg-green-700"
            size="lg"
            disabled={loading}
            onClick={handleWeChatLogin}
          >
            <Text className="text-white">{loading ? '登录中...' : '微信一键登录'}</Text>
          </Button>
          
          <View className="text-center text-xs text-gray-400 mt-4">
            <Text>登录即表示同意</Text>
            <Text className="text-green-600">《用户协议》</Text>
            <Text>和</Text>
            <Text className="text-green-600">《隐私政策》</Text>
          </View>
        </CardContent>
      </Card>
    </View>
  )
}

export default LoginPage
