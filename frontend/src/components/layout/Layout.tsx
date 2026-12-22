import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import FeedbackButton from './FeedbackButton'
import RequestsNotice from './RequestsNotice'
import UpdatesNotice from './UpdatesNotice'
import { TEST_MODE } from '../../lib/testMode'
import { DEMO_PREVIEW } from '../../lib/api'

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      {TEST_MODE && (
        <p className="bg-anthracite text-white text-xs text-center text-balance px-4 py-2">
          <strong className="font-semibold">Version test</strong> : les rendez-vous et les commandes ne sont pas réels.
        </p>
      )}
      {DEMO_PREVIEW && (
        <p className="bg-gold text-white text-xs text-center text-balance px-4 py-2">
          <strong className="font-semibold">Aperçu démo</strong> : des professionnelles fictives sont ajoutées.{' '}
          <a href="/?demo=0" className="underline">Quitter la démo</a>
        </p>
      )}
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <RequestsNotice />
      <UpdatesNotice />
      {TEST_MODE && <FeedbackButton />}
    </div>
  )
}
