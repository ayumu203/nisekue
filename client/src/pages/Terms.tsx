import LegalDocumentPage from '@/components/legal/LegalDocumentPage'
import terms from '../../locale/legal/Terms.json'

export default function Terms() {
  return <LegalDocumentPage currentKey="terms" document={terms} />
}
