import React, { useState, useEffect, useRef } from 'react';
import { useFlexSelector } from '@twilio/flex-ui';
import { Theme } from '@twilio-paste/core/theme';
import { Box } from '@twilio-paste/core/box';
import { Text } from '@twilio-paste/core/text';
import { Badge } from '@twilio-paste/core/badge';
import { Tabs, Tab, TabList, TabPanels, TabPanel } from '@twilio-paste/core/tabs';
import { useUID } from '@twilio-paste/core/uid-library';

// ── Fake CRM data ──────────────────────────────────────────────────────────────

const CUSTOMER = {
  name: 'Robert Tables',
  customerId: 'CID-00492817',
  dob: '12 Mar 1985',
  email: 'r.tables@gmail.com',
  phone: '07356176448',
  address: '14 Acacia Avenue, London, SW1A 1AA',
  segment: 'Premier',
  since: 'Jan 2019',
  relationship_manager: 'Claire Weston',
};

const ACCOUNTS = [
  { type: 'Current Account', number: '**** 4821', balance: '£3,204.50', flag: null },
  { type: 'Savings ISA', number: '**** 9143', balance: '£12,840.00', flag: null },
  { type: 'Credit Card', number: '**** 8943', balance: '-£1,200.00', flag: 'Wire transfer pending' },
];

const TRANSACTIONS = [
  { date: 'Today 03:12', desc: 'Wire Transfer — ACCT *8943', amount: '-£2,500.00', status: 'Pending', flag: true },
  { date: 'Yesterday', desc: 'Contactless — Tesco Express', amount: '-£8.40', status: 'Cleared', flag: false },
  { date: '07 Jun', desc: 'Salary — Twilio Inc', amount: '+£4,950.00', status: 'Cleared', flag: false },
  { date: '05 Jun', desc: 'Direct Debit — BT Broadband', amount: '-£42.99', status: 'Cleared', flag: false },
  { date: '01 Jun', desc: 'ATM Withdrawal — Canary Wharf', amount: '-£200.00', status: 'Cleared', flag: false },
];

const CONTACT_HISTORY = [
  { date: 'Today 05:38', channel: 'Voice (AI)', summary: 'Fraud alert flagged. Escalated to human agent.' },
  { date: 'Today 05:35', channel: 'WhatsApp', summary: 'Customer asked about status of $2,500 wire transfer.' },
  { date: 'Today 05:31', channel: 'SMS', summary: 'Fraud alert sent. Customer replied N to reject wire transfer.' },
  { date: '15 May', channel: 'Voice', summary: 'Balance enquiry. Issue resolved.' },
  { date: '02 Apr', channel: 'Web Chat', summary: 'Updated home address. Verified via OTP.' },
];

const CHANNEL_VARIANTS = {
  'Voice (AI)': 'decorative10',
  'Voice': 'decorative20',
  'WhatsApp': 'decorative30',
  'SMS': 'decorative40',
  'Web Chat': 'decorative50',
};

// ── Small components ───────────────────────────────────────────────────────────

const Field = ({ label, value }) => (
  <Box marginBottom="space40" marginRight="space80">
    <Text as="p" fontSize="fontSize10" fontWeight="fontWeightSemibold" color="colorTextWeak" marginBottom="space10">
      {label.toUpperCase()}
    </Text>
    <Text as="p" fontSize="fontSize30" color="colorText">{value}</Text>
  </Box>
);

const ChannelBadge = ({ channel }) => (
  <Badge as="span" variant={CHANNEL_VARIANTS[channel] || 'neutral'}>{channel}</Badge>
);

// ── Idle screen ────────────────────────────────────────────────────────────────

const IdleScreen = ({ onShowProfile }) => (
  <div style={{
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', height: '100%', minHeight: '100%',
    background: 'linear-gradient(160deg, #0f0f0f 0%, #1a1a1a 60%, #2a0a10 100%)',
  }}>
    <div style={{
      width: 96, height: 96, borderRadius: '50%',
      background: 'linear-gradient(135deg, #C0132C, #8b0d1f)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 48, marginBottom: 24,
      boxShadow: '0 0 40px rgba(192,19,44,0.4)',
    }}>🦉</div>

    <div style={{ color: '#ffffff', fontSize: 28, fontWeight: 700, marginBottom: 6, letterSpacing: '-0.5px' }}>
      Owl Bank
    </div>
    <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 13, marginBottom: 40, letterSpacing: 2, textTransform: 'uppercase' }}>
      Contact Centre
    </div>

    <div style={{ width: 40, height: 2, background: '#C0132C', borderRadius: 2, marginBottom: 40 }} />

    <div style={{ display: 'flex', gap: 48, marginBottom: 48 }}>
      {[{ label: 'Queue', value: '3' }, { label: 'Handling', value: '12' }, { label: 'Avg Wait', value: '1m 24s' }].map(function(s) {
        return (
          <div key={s.label} style={{ textAlign: 'center' }}>
            <div style={{ color: '#C0132C', fontSize: 28, fontWeight: 700, lineHeight: 1 }}>{s.value}</div>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginTop: 4 }}>{s.label}</div>
          </div>
        );
      })}
    </div>

    {/* Manual trigger button */}
    <button
      onClick={onShowProfile}
      style={{
        marginTop: 8,
        padding: '12px 32px',
        background: 'linear-gradient(135deg, #C0132C, #8b0d1f)',
        color: '#fff',
        border: 'none',
        borderRadius: 8,
        fontSize: 14,
        fontWeight: 600,
        cursor: 'pointer',
        letterSpacing: 0.5,
        boxShadow: '0 4px 20px rgba(192,19,44,0.4)',
      }}
    >
      👤 Load Customer Profile
    </button>
  </div>
);

// ── Active CRM view ────────────────────────────────────────────────────────────

const ActiveCRM = ({ onHideProfile }) => {
  const tabId = useUID();
  return (
    <Theme.Provider theme="default">
      <Box backgroundColor="colorBackground" height="100%" overflowY="auto">
        {/* Back button */}
        <Box
          padding="space40"
          borderBottomWidth="borderWidth10"
          borderBottomStyle="solid"
          borderBottomColor="colorBorderWeaker"
          display="flex"
          justifyContent="space-between"
          alignItems="center"
        >
          <Text as="p" fontSize="fontSize10" color="colorTextWeak" fontWeight="fontWeightSemibold">
            🦉 OWL BANK CRM
          </Text>
          <button
            onClick={onHideProfile}
            style={{
              background: 'none', border: '1px solid #e0e0e0', borderRadius: 6,
              padding: '4px 12px', fontSize: 12, cursor: 'pointer', color: '#666',
            }}
          >
            ← Back
          </button>
        </Box>

        <Box padding="space60">
          <Box display="flex" alignItems="center" justifyContent="space-between" marginBottom="space60">
            <Box>
              <Text as="h1" fontSize="fontSize60" fontWeight="fontWeightBold" color="colorText">{CUSTOMER.name}</Text>
              <Text as="p" fontSize="fontSize20" color="colorTextWeak">{CUSTOMER.customerId} · Customer since {CUSTOMER.since}</Text>
            </Box>
            <Badge as="span" variant="decorative10">&#11088; {CUSTOMER.segment}</Badge>
          </Box>

          <Tabs baseId={tabId} initialActiveId={tabId + '-profile'}>
            <TabList aria-label="CRM sections">
              <Tab id={tabId + '-profile'}>Profile</Tab>
              <Tab id={tabId + '-accounts'}>Accounts</Tab>
              <Tab id={tabId + '-transactions'}>Transactions</Tab>
              <Tab id={tabId + '-history'}>Contact History</Tab>
            </TabList>
            <TabPanels>
              <TabPanel id={tabId + '-profile'}>
                <Box paddingTop="space50" display="flex" flexWrap="wrap">
                  <Field label="Date of Birth" value={CUSTOMER.dob} />
                  <Field label="Email" value={CUSTOMER.email} />
                  <Field label="Phone" value={CUSTOMER.phone} />
                  <Field label="Relationship Manager" value={CUSTOMER.relationship_manager} />
                  <Field label="Address" value={CUSTOMER.address} />
                </Box>
              </TabPanel>

              <TabPanel id={tabId + '-accounts'}>
                <Box paddingTop="space50">
                  {ACCOUNTS.map(function(acc) {
                    return (
                      <Box
                        key={acc.number}
                        backgroundColor={acc.flag ? 'colorBackgroundDestructiveWeakest' : 'colorBackgroundBody'}
                        borderRadius="borderRadius30" padding="space50" marginBottom="space40"
                        borderWidth="borderWidth10" borderStyle="solid"
                        borderColor={acc.flag ? 'colorBorderDestructive' : 'colorBorderWeaker'}
                      >
                        <Box display="flex" justifyContent="space-between" alignItems="center">
                          <Box>
                            <Text as="p" fontWeight="fontWeightSemibold" fontSize="fontSize30">{acc.type}</Text>
                            <Text as="p" fontSize="fontSize20" color="colorTextWeak">{acc.number}</Text>
                          </Box>
                          <Box textAlign="right">
                            <Text as="p" fontWeight="fontWeightBold" fontSize="fontSize40">{acc.balance}</Text>
                            {acc.flag && <Text as="p" fontSize="fontSize10" color="colorTextDestructive">&#9888; {acc.flag}</Text>}
                          </Box>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </TabPanel>

              <TabPanel id={tabId + '-transactions'}>
                <Box paddingTop="space50">
                  {TRANSACTIONS.map(function(tx, i) {
                    return (
                      <Box
                        key={i} display="flex" justifyContent="space-between" alignItems="center"
                        paddingY="space40" paddingX={tx.flag ? 'space40' : undefined}
                        marginBottom={tx.flag ? 'space20' : undefined}
                        borderBottomWidth="borderWidth10" borderBottomStyle="solid" borderBottomColor="colorBorderWeaker"
                        backgroundColor={tx.flag ? 'colorBackgroundDestructiveWeakest' : undefined}
                        borderRadius={tx.flag ? 'borderRadius20' : undefined}
                      >
                        <Box>
                          <Text as="p" fontSize="fontSize30"
                            fontWeight={tx.flag ? 'fontWeightSemibold' : 'fontWeightNormal'}
                            color={tx.flag ? 'colorTextDestructive' : 'colorText'}>
                            {tx.flag ? '⚠ ' : ''}{tx.desc}
                          </Text>
                          <Text as="p" fontSize="fontSize20" color="colorTextWeak">{tx.date} · {tx.status}</Text>
                        </Box>
                        <Text as="p" fontWeight="fontWeightBold" fontSize="fontSize30"
                          color={tx.amount.startsWith('+') ? 'colorTextSuccess' : tx.flag ? 'colorTextDestructive' : 'colorText'}>
                          {tx.amount}
                        </Text>
                      </Box>
                    );
                  })}
                </Box>
              </TabPanel>

              <TabPanel id={tabId + '-history'}>
                <Box paddingTop="space50">
                  {CONTACT_HISTORY.map(function(item, i) {
                    return (
                      <Box key={i} paddingY="space40" borderBottomWidth="borderWidth10" borderBottomStyle="solid" borderBottomColor="colorBorderWeaker">
                        <Box display="flex" alignItems="center" columnGap="space30" marginBottom="space20">
                          <ChannelBadge channel={item.channel} />
                          <Text as="span" fontSize="fontSize20" color="colorTextWeak">{item.date}</Text>
                        </Box>
                        <Text as="p" fontSize="fontSize30" color="colorText">{item.summary}</Text>
                      </Box>
                    );
                  })}
                </Box>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Box>
      </Box>
    </Theme.Provider>
  );
};

// ── Root ───────────────────────────────────────────────────────────────────────

// Module-level flag persists across Flex remounts of the CRM container
let _persistedShow = false;

const CRMPanel = () => {
  const hasTasks = useFlexSelector(state => state.flex.worker.tasks.size > 0);

  // Initialise from the persisted flag OR from current task state
  const [showProfile, _setShowProfile] = useState(() => _persistedShow || hasTasks);

  // Wrap setter so we also update the module-level persisted flag
  const setShowProfile = (val) => {
    _persistedShow = val;
    _setShowProfile(val);
  };

  // Keep in sync when task state changes (new call arrives or call ends)
  const prevHasTasks = useRef(hasTasks);
  useEffect(() => {
    if (hasTasks && !prevHasTasks.current) {
      // A task just arrived — always show profile
      setShowProfile(true);
    } else if (!hasTasks && prevHasTasks.current) {
      // All tasks ended — return to idle
      setShowProfile(false);
    }
    prevHasTasks.current = hasTasks;
  }, [hasTasks]);

  return showProfile
    ? <ActiveCRM onHideProfile={() => setShowProfile(false)} />
    : <IdleScreen onShowProfile={() => setShowProfile(true)} />;
};

export default CRMPanel;
