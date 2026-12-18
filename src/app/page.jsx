'use client';

import { useEffect, useState } from 'react';
import App from '../App';
import ErrorBoundary from '../components/ErrorBoundary';

export default function Page() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <ErrorBoundary><App /></ErrorBoundary> : null;
}
