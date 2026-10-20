import { redirect } from 'next/navigation'

/** /get-started is not a content page — send users (and crawlers) to contact. */
export default function GetStartedRedirect() {
  redirect('/contact')
}
