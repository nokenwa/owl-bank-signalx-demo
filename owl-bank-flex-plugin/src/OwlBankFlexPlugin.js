import React from "react";
import { FlexPlugin } from "@twilio/flex-plugin";

import CustomTaskList from "./components/CustomTaskList/CustomTaskList";
import CRMPanel from "./components/CRMPanel/CRMPanel";
import LiveIntelligence from "./components/LiveIntelligence/LiveIntelligence";

const PLUGIN_NAME = "OwlBankFlexPlugin";

export default class OwlBankFlexPlugin extends FlexPlugin {
  constructor() {
    super(PLUGIN_NAME);
  }

  async init(flex, manager) {
    // Fraud Brief tab
    flex.TaskCanvasTabs.Content.add(
      <flex.Tab
        key="owl-bank-fraud-brief"
        uniqueName="owl-bank-fraud-brief"
        label="🦉 Fraud Brief"
      >
        <CustomTaskList key="owl-bank-fraud-panel" />
      </flex.Tab>,
      { sortOrder: 10 },
    );

    // Live Intelligence tab
    flex.TaskCanvasTabs.Content.add(
      <flex.Tab
        key="owl-bank-intelligence"
        uniqueName="owl-bank-intelligence"
        label="🧠 Intelligence"
      >
        <LiveIntelligence key="owl-bank-intelligence-panel" />
      </flex.Tab>,
      { sortOrder: 11 },
    );

    // Nuclear: replace Panel2 (the whole right panel) — bypasses CRMContainer
    // visibility controls that get hidden when ProfileConnector fails
    flex.AgentDesktopView.Panel2.Content.replace(
      <CRMPanel key="owl-bank-crm" />,
      { sortOrder: -1 },
    );
  }
}
