import { PrivacyPolicy } from '../content/legal/Privacy'
import { TermsOfService } from '../content/legal/Terms'
import { Tokushoho } from '../content/legal/Tokushoho'

export function LegalPage({ route }: { route: 'legal/terms' | 'legal/privacy' | 'legal/tokushoho' }) {
  return (
    <div className="page page--narrow legal">
      {route === 'legal/terms' && <TermsOfService />}
      {route === 'legal/privacy' && <PrivacyPolicy />}
      {route === 'legal/tokushoho' && <Tokushoho />}
    </div>
  )
}
