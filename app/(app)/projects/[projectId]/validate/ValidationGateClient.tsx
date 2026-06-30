'use client';

import { useRouter } from 'next/navigation';
import { ValidationGate } from '@/components/validation/ValidationGate';
import type { ValidationResult, CulturalOverrides } from '@/types/validation';

interface Props {
  projectId: string;
  initialResult: ValidationResult | null;
  initialOverrides: CulturalOverrides;
  redirectTo: string;
}

export function ValidationGateClient({ projectId, initialResult, initialOverrides, redirectTo }: Props) {
  const router = useRouter();
  return (
    <ValidationGate
      projectId={projectId}
      initialResult={initialResult}
      initialOverrides={initialOverrides}
      onValidated={() => router.push(redirectTo)}
    />
  );
}
