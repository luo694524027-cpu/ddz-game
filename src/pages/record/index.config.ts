export default typeof definePageConfig === 'function'
  ? definePageConfig({
      navigationBarTitleText: '战绩'
    })
  : {
      navigationBarTitleText: '战绩'
    }
