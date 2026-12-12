import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import './index.css'

export default function App() {
  return <BrowserRouter><main className="min-h-screen p-8"><h1 className="text-3xl font-bold">DependencyGuard</h1><p className="mt-2 text-slate-600">Dependency analysis foundation is ready.</p><Toaster /></main></BrowserRouter>
}
