import React, { useState } from 'react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import fixtures from './fixtures.json';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Container,
  Field,
  Input,
  PageHeader,
  StatusPill,
} from '../ui';

function ContractPreview() {
  const [checked, setChecked] = useState(true);
  return (
    <div dir="rtl" className="min-h-screen bg-[var(--pnh-bg)] text-[var(--pnh-text)] py-10">
      <Container size="md" className="space-y-6">
        <PageHeader
          eyebrow={fixtures.brand}
          title={fixtures.title}
          description={fixtures.subtitle}
          actions={<StatusPill tone="confirmed">{fixtures.badge}</StatusPill>}
        />
        <Card className="space-y-5">
          <Alert tone="info" title={fixtures.alertTitle}>
            {fixtures.alertBody}
          </Alert>
          <Field label={fixtures.fieldLabel} htmlFor="cp-name" required>
            <Input id="cp-name" placeholder={fixtures.fieldPlaceholder} />
          </Field>
          <Checkbox
            id="cp-agree"
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
            label={fixtures.consent}
          />
          <div className="flex flex-wrap gap-3">
            <Button variant="primary">{fixtures.btnPrimary}</Button>
            <Button variant="secondary">{fixtures.btnSecondary}</Button>
          </div>
        </Card>
      </Container>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ContractPreview />
  </StrictMode>,
);
