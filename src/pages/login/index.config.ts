export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '登录',
      navigationBarBackgroundColor: '#1B7F37',
      navigationBarTextStyle: 'white'
    })
  : {
      navigationBarTitleText: '登录',
      navigationBarBackgroundColor: '#1B7F37',
      navigationBarTextStyle: 'white'
    }
