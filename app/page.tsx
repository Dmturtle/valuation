import { Suspense } from 'react';
import Dashboard from '@/components/Dashboard';

async function WithQuery({ searchParams }: Pick<PageProps<'/'>, 'searchParams'>) {
  const raw = (await searchParams).s;
  const query = typeof raw === 'string' ? `s=${raw}` : '';
  return <Dashboard initialQuery={query} />;
}

export default function Page({ searchParams }: PageProps<'/'>) {
  return (
    <Suspense fallback={<main><p>불러오는 중…</p></main>}>
      <WithQuery searchParams={searchParams} />
    </Suspense>
  );
}
