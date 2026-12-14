import React, { useState } from 'react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../index.css';
import App from '../App';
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
  const [tab, setTab] = useState<'contract' | 'kit'>('contract');
  const [checked, setChecked] = useState(true);
  return (
    <div dir="rtl" className="min-h-screen bg-[var(--pnh-bg)] text-[var(--pnh-text)]">
      <div className="no-print sticky top-0 z-30 border-b border-[var(--pnh-border)] bg-[var(--pnh-surface-elevated)]/90 backdrop-blur-md">
        <Container size="md" className="py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="font-extrabold text-sm sm:text-base">{fixtures.brand}</span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={tab === 'contract' ? 'primary' : 'secondary'}
              onClick={() => setTab('contract')}
            >
              {fixtures.tabs.contract}
            </Button>
            <Button
              size="sm"
              variant={tab === 'kit' ? 'primary' : 'secondary'}
              onClick={() => setTab('kit')}
            >
              {fixtures.tabs.kit}
            </Button>
          </div>
        </Container>
      </div>

      {tab === 'contract' ? (
        <App />
      ) : (
        <Container size="md" className="py-10 space-y-6">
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
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ContractPreview />
  </StrictMode>,
);
