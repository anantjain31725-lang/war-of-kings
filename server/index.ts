import { createBattleServer } from './app'

const { http } = createBattleServer()
const port = Number(process.env.PORT ?? 3210)
http.listen(port, () => {
  console.log('War of Kings room server listening on port', port)
})
