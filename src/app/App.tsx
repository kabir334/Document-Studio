import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Toaster } from 'sonner'
import { Sidebar } from '../components/Sidebar'
import { Overview } from '../pages/Overview'
import { NewDocument } from '../pages/NewDocument'
import { Templates } from '../pages/Templates'
import { MyDocuments } from '../pages/MyDocuments'
import { DataSources } from '../pages/DataSources'
import { Components } from '../pages/Components'
import { Preferences } from '../pages/Preferences'
import { CustomTemplateEditor } from '../pages/CustomTemplateEditor'
import { ConversionQueue } from '../pages/ConversionQueue'
import { Convert } from '../pages/Convert'
import { useConversionQueueProcessor } from '../hooks/useConversionQueue'
import { hydrateLocalStorageFromIdb, PERSIST_KEYS } from '../services/browserStore'

function AppShell() {
  useConversionQueueProcessor()

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-auto bg-app">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/new" element={<NewDocument />} />
          <Route path="/documents" element={<MyDocuments />} />
          <Route path="/convert" element={<Convert />} />
          <Route path="/queue" element={<ConversionQueue />} />
          <Route path="/templates/new" element={<CustomTemplateEditor mode="create" />} />
          <Route path="/templates/:id/edit" element={<CustomTemplateEditor mode="edit" />} />
          <Route path="/templates" element={<Templates />} />
          <Route path="/components" element={<Components />} />
          <Route path="/data-sources" element={<DataSources />} />
          <Route path="/preferences" element={<Preferences />} />
        </Routes>
      </main>
      <Toaster richColors position="bottom-right" />
    </div>
  )
}

export function App() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void hydrateLocalStorageFromIdb([...PERSIST_KEYS]).finally(() => setReady(true))
  }, [])

  if (!ready) {
    return (
      <div className="flex h-screen items-center justify-center bg-app text-sm text-app-muted">
        Restoring saved data…
      </div>
    )
  }

  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}
