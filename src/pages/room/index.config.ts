export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '游戏房间',
      navigationBarBackgroundColor: '#145A28',
      navigationBarTextStyle: 'white'
    })
  : {
      navigationBarTitleText: '游戏房间',
      navigationBarBackgroundColor: '#145A28',
      navigationBarTextStyle: 'white'
    }
