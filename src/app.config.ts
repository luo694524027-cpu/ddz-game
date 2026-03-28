export default defineAppConfig({
  pages: [
    'pages/login/index',
    'pages/lobby/index',
    'pages/room/index',
    'pages/record/index',
    'pages/profile/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#1B7F37',
    navigationBarTitleText: '趣味斗地主',
    navigationBarTextStyle: 'white'
  },
  tabBar: {
    color: '#9CA3AF',
    selectedColor: '#1B7F37',
    backgroundColor: '#FFFFFF',
    borderStyle: 'black',
    list: [
      {
        pagePath: 'pages/lobby/index',
        text: '大厅',
        iconPath: './assets/tabbar/home.png',
        selectedIconPath: './assets/tabbar/home-active.png'
      },
      {
        pagePath: 'pages/record/index',
        text: '战绩',
        iconPath: './assets/tabbar/trophy.png',
        selectedIconPath: './assets/tabbar/trophy-active.png'
      },
      {
        pagePath: 'pages/profile/index',
        text: '我的',
        iconPath: './assets/tabbar/user.png',
        selectedIconPath: './assets/tabbar/user-active.png'
      }
    ]
  }
})
