'use client';

import { useRouter } from 'next/navigation';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

export function ShoppingTabs({ value }: { value: 'list' | 'deals' }) {
  const router = useRouter();
  return (
    <SegmentedControl
      ariaLabel="Sección"
      value={value}
      onChange={(v) => v !== value && router.push(v === 'deals' ? '/shopping/deals' : '/shopping')}
      segments={[
        { value: 'list', label: 'Lista' },
        { value: 'deals', label: 'Ofertas' },
      ]}
    />
  );
}
