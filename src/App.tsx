import { useEffect, useState } from 'react'

// バックエンドから返ってくる User の型定義
type User = {
  id: number
  name: string
  email: string
}

function App() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)

  // 環境変数から API のベース URL を取得（なければ localhost:8080）
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080'

  useEffect(() => {
    // バックエンドの /users エンドポイントからデータ取得
    fetch(`${apiUrl}/users`)
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP error! status: ${res.status}`)
        }
        return res.json()
      })
      .then((data: User[]) => {
        setUsers(data)
        setLoading(false)
      })
      .catch((err) => {
        console.error('Fetch error:', err)
        setError(err.message)
        setLoading(false)
      })
  }, [apiUrl])

  return (
    <div style={{ padding: '40px', fontFamily: 'sans-serif', maxWidth: '600px', margin: '0 auto' }}>
      <h1>Hermes Frontend</h1>
      <h2>📦 Cloud SQL からの取得テスト</h2>

      {loading && <p>データを読み込み中...</p>}
      {error && <p style={{ color: 'red' }}>エラーが発生しました: {error}</p>}

      {!loading && !error && (
        <ul>
          {users.map((user) => (
            <li key={user.id} style={{ marginBottom: '10px' }}>
              <strong>{user.name}</strong> ({user.email})
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default App