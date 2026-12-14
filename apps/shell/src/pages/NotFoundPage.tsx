import { Link } from 'react-router';

import { PlaceholderPage } from './Placeholder';

export function NotFoundPage() {
  return (
    <PlaceholderPage title="Page not found">
      <p>The page you are looking for does not exist.</p>
      <Link to="/catalog">Back to the catalog</Link>
    </PlaceholderPage>
  );
}
