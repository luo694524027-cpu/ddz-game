export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '游戏大厅'
    })
  : {
      navigationBarTitleText: '游戏大厅'
    }
