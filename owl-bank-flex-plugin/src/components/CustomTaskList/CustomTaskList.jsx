import React from 'react';
import { useFlexSelector, TaskHelper } from '@twilio/flex-ui';
import { Theme } from '@twilio-paste/core/theme';
import { Box } from '@twilio-paste/core/box';
import { Text } from '@twilio-paste/core/text';
import { Badge } from '@twilio-paste/core/badge';
import { Separator } from '@twilio-paste/core/separator';
import { Stack } from '@twilio-paste/core/stack';

// ── helpers ──────────────────────────────────────────────────────────────────

const FAKE_ATTRS = {
  name: 'Robert Tables',
  department: 'fraud',
  priority: 'high',
  case_ref: 'REF-2024-8943',
  issue: 'Unauthorized wire transfer $2500',
  ai_summary:
    'Customer flagged a $2,500 wire transfer to ACCT *8943 as unauthorized. ' +
    'Transfer is on hold. Customer identity verified. Ready for human review.',
  channel: 'voice',
  from: '07356176448',
};

function getAttrs(task) {
  if (!task) return FAKE_ATTRS;
  const a = task.attributes ?? {};
  // Fill any missing fields with fake defaults so the panel always looks full
  return {
    name: a.name ?? a.customerName ?? FAKE_ATTRS.name,
    department: a.department ?? FAKE_ATTRS.department,
    priority: a.priority ?? FAKE_ATTRS.priority,
    case_ref: a.case_ref ?? FAKE_ATTRS.case_ref,
    issue: a.issue ?? FAKE_ATTRS.issue,
    ai_summary: a.ai_summary ?? FAKE_ATTRS.ai_summary,
    channel: a.channel ?? FAKE_ATTRS.channel,
    from: a.from ?? FAKE_ATTRS.from,
  };
}

// ── sub-components ────────────────────────────────────────────────────────────

const Field = ({ label, children }) => (
  <Box marginBottom="space40">
    <Text as="p" fontSize="fontSize10" fontWeight="fontWeightSemibold" color="colorTextWeak" marginBottom="space10">
      {label.toUpperCase()}
    </Text>
    <Text as="p" fontSize="fontSize30" color="colorText">
      {children}
    </Text>
  </Box>
);

const PriorityBadge = ({ priority }) => {
  const variant = priority === 'high' ? 'error' : priority === 'medium' ? 'warning' : 'neutral';
  return (
    <Badge as="span" variant={variant}>
      {priority?.toUpperCase() ?? 'NORMAL'}
    </Badge>
  );
};

// ── main component ────────────────────────────────────────────────────────────

const FraudContextPanel = ({ task }) => {
  const attrs = getAttrs(task);

  return (
    <Theme.Provider theme="default">
      <Box padding="space60" backgroundColor="colorBackground" height="100%" overflowY="auto">

        {/* Header */}
        <Box
          backgroundColor="colorBackgroundDestructiveWeakest"
          borderRadius="borderRadius30"
          padding="space50"
          marginBottom="space60"
          borderLeftWidth="borderWidth30"
          borderLeftStyle="solid"
          borderLeftColor="colorBorderDestructive"
        >
          <Text as="p" fontSize="fontSize10" fontWeight="fontWeightSemibold" color="colorTextDestructive" marginBottom="space20">
            🦉 OWL BANK — AI HANDOFF BRIEF
          </Text>
          <Text as="p" fontSize="fontSize50" fontWeight="fontWeightBold" color="colorTextDestructive">
            ⚠ FRAUD ALERT — {attrs.priority?.toUpperCase()} PRIORITY
          </Text>
        </Box>

        {/* Customer */}
        <Box marginBottom="space60">
          <Text as="h2" fontSize="fontSize30" fontWeight="fontWeightSemibold" color="colorTextWeak" marginBottom="space30">
            CUSTOMER
          </Text>
          <Stack orientation="horizontal" spacing="space40">
            <Field label="Name">{attrs.name}</Field>
            <Field label="Phone">{attrs.from}</Field>
            <Field label="Channel">{attrs.channel}</Field>
          </Stack>
        </Box>

        <Separator orientation="horizontal" verticalSpacing="space40" />

        {/* Case */}
        <Box marginBottom="space60">
          <Text as="h2" fontSize="fontSize30" fontWeight="fontWeightSemibold" color="colorTextWeak" marginBottom="space30">
            CASE DETAILS
          </Text>
          <Stack orientation="horizontal" spacing="space40">
            <Field label="Case Ref">{attrs.case_ref}</Field>
            <Field label="Priority"><PriorityBadge priority={attrs.priority} /></Field>
            <Field label="Department">{attrs.department?.toUpperCase()}</Field>
          </Stack>
          <Field label="Issue">{attrs.issue}</Field>
        </Box>

        <Separator orientation="horizontal" verticalSpacing="space40" />

        {/* AI Summary */}
        <Box marginBottom="space60">
          <Text as="h2" fontSize="fontSize30" fontWeight="fontWeightSemibold" color="colorTextWeak" marginBottom="space30">
            🤖 AI SUMMARY
          </Text>
          <Box
            backgroundColor="colorBackgroundPrimaryWeakest"
            borderRadius="borderRadius30"
            padding="space50"
            borderLeftWidth="borderWidth20"
            borderLeftStyle="solid"
            borderLeftColor="colorBorderPrimary"
          >
            <Text as="p" fontSize="fontSize30" color="colorText" lineHeight="lineHeight40">
              {attrs.ai_summary}
            </Text>
          </Box>
        </Box>

        <Separator orientation="horizontal" verticalSpacing="space40" />

        {/* Suggested actions */}
        <Box>
          <Text as="h2" fontSize="fontSize30" fontWeight="fontWeightSemibold" color="colorTextWeak" marginBottom="space30">
            SUGGESTED ACTIONS
          </Text>
          {[
            '1. Confirm customer identity (DOB + last 4 of card)',
            '2. Verify the wire transfer to ACCT *8943 is on hold',
            '3. Issue formal fraud dispute — case ref REF-2024-8943',
            '4. Escalate to wire team if transfer already settled',
          ].map((action) => (
            <Box key={action} marginBottom="space20">
              <Text as="p" fontSize="fontSize30" color="colorText">{action}</Text>
            </Box>
          ))}
        </Box>

      </Box>
    </Theme.Provider>
  );
};

// Flex wraps the selected task via props when used in TaskCanvas
const CustomTaskList = (props) => {
  const selectedTask = useFlexSelector((state) => {
    const tasks = state.flex.worker.tasks;
    const sid = state.flex.view.selectedTaskSid;
    return sid ? tasks.get(sid) : tasks.values().next().value;
  });

  return <FraudContextPanel task={selectedTask} />;
};

export default CustomTaskList;
