import LegalDocumentPage from '@/components/legal/LegalDocumentPage'
import privacy from '../../locale/legal/Privacy.json'

export default function Privacy() {
  return <LegalDocumentPage currentKey="privacy" document={privacy} />
}
