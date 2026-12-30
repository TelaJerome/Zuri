import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Footer from './Footer'
import FeedbackButton from './FeedbackButton'
import RequestsNotice from './RequestsNotice'
import UpdatesNotice from './UpdatesNotice'

export default function Layout() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <RequestsNotice />
      <UpdatesNotice />
      <FeedbackButton />
    </div>
  )
}
