import { NameChangeReasonBanner } from "#components/forms/NameChangeReasonBanner";
import { PovertyResult } from "#components/forms/PovertyResult";
import { defineSteps } from "#lib/forms/defineForm";
import type { Condition } from "#lib/forms/questions";
import { q } from "#lib/forms/questions";
import { USD_FORMAT } from "#lib/utils/formatCurrency";

const MTPC_ASSISTANCE_URL = "https://www.masstpc.org/what-we-do/ida-network/";

const isHoused: Condition = (data) => data.isCurrentlyUnhoused !== true;

export const qualifiesForFeeWaiver: Condition = (data) =>
  data.indigencyBasis === "public-assistance" ||
  data.indigencyBasis === "income" ||
  data.indigencyBasis === "unable-to-pay";

export default defineSteps([
  {
    id: "new-name",
    title: "What is your new name?",
    description:
      "This is the name you're making official! Type it exactly as you want it to appear.",
    questions: [q.name("newName")],
  },
  {
    id: "current-name",
    title: "What is your current legal name?",
    description:
      "This is the name you're leaving behind. Type it exactly as it appears on your ID.",
    questions: [q.name("oldName")],
  },
  {
    id: "reason",
    title: "What is the reason you're changing your name?",
    questions: [
      q.longText("reasonForChangingName", {
        label: "Reason for name change",
      }),
      q.display(NameChangeReasonBanner),
      q.checkbox("hasNoRecordOfOtherStateConvictionsProbationParole", {
        label:
          "I certify that I have no record of convictions, probation, or parole in any other state.",
        reviewLabel:
          "No record of convictions, probation, or parole in any other state?",
      }),
    ],
  },
  {
    id: "contact-info",
    title: "What is your contact information?",
    description:
      "The court uses this to communicate with you about your filing status.",
    questions: [
      q.phone("phoneNumber"),
      q.email("email", { reviewLabel: "Email" }),
    ],
  },
  {
    id: "birthplace",
    title: "Where were you born?",
    questions: [
      q.shortText("birthplaceCity", {
        label: "City",
        reviewLabel: "City of birth",
      }),
      q.comboBox("birthplaceCountry", {
        label: "Country",
        reviewLabel: "Country of birth",
        placeholder: "Select a country",
      }),
      q.comboBox("birthplaceState", {
        when: (data) => data.birthplaceCountry === "US",
        label: "State",
        reviewLabel: "State of birth",
        placeholder: "Select a state",
      }),
    ],
  },
  {
    id: "date-of-birth",
    title: "What is your date of birth?",
    questions: [q.memorableDate("dateOfBirth", { label: "Date of birth" })],
  },
  {
    id: "address",
    title: "What is your residential address?",
    description:
      "You must file your name change in the county where you live. We'll help you find where to file.",
    questions: [
      q.checkbox("isCurrentlyUnhoused", {
        label: "I am currently unhoused or without permanent housing",
        reviewLabel: "Currently unhoused?",
      }),
      q.banner(
        "We recommend reaching out to the [Massachusetts Transgender Political Coalition](https://www.masstpc.org/homelessness/). MTPC can provide an address to use for your name change application and connect you with housing resources.",
        { when: (data) => data.isCurrentlyUnhoused === true },
      ),
      q.address("residence", {
        when: isHoused,
        address2: true,
        county: true,
      }),
      q.checkbox("isMailingAddressDifferentFromResidence", {
        when: isHoused,
        label: "I use a different mailing address",
        reviewLabel: "Mailing address different from residence?",
      }),
      q.subsection([q.address("mailing", { address2: true })], {
        when: (data) =>
          isHoused(data) &&
          data.isMailingAddressDifferentFromResidence === true,
        title: "What is your mailing address?",
      }),
    ],
  },
  {
    id: "previous-name-change",
    title: "Have you ever changed your name before?",
    questions: [
      q.yesNo("hasPreviousNameChange", {
        reviewLabel: "Has previous name change?",
        yesLabel: "Yes, I've changed my name",
        noLabel: "No, I've never changed my name",
      }),
      q.subsection(
        [
          q.shortText("previousNameFrom", {
            label: "From",
            reviewLabel: "Previous name from",
          }),
          q.shortText("previousNameTo", {
            label: "To",
            reviewLabel: "Previous name to",
          }),
          q.longText("previousNameReason", {
            label: "Reason for change",
            reviewLabel: "Previous name reason",
          }),
        ],
        {
          when: (data) => data.hasPreviousNameChange === true,
          title: "Please list your past legal name.",
        },
      ),
    ],
  },
  {
    id: "other-names",
    title: "Have you ever used any other name or alias?",
    description:
      "This includes any names that you have used over a long period of time but did not change legally.",
    questions: [
      q.yesNo("hasUsedOtherNameOrAlias", {
        reviewLabel: "Has used other name or alias?",
        yesLabel: "Yes, I've used other names",
        noLabel: "No, there are no other major names I've used",
      }),
      q.banner(
        "This does not include nicknames or other names you've used for short periods of time.",
      ),
      q.subsection(
        [
          q.longText("otherNamesOrAliases", {
            label: "Other names or aliases",
          }),
        ],
        {
          when: (data) => data.hasUsedOtherNameOrAlias === true,
          title: "Please list all names you haven't previously listed.",
        },
      ),
    ],
  },
  {
    id: "interpreter",
    title:
      "If there is a hearing for your name change, do you need an interpreter?",
    description: "In most cases, a hearing is not required.",
    questions: [
      q.yesNo("isInterpreterNeeded", {
        reviewLabel: "Interpreter needed?",
        yesLabel: "Yes, I need an interpreter",
        noLabel: "No, I don't need an interpreter",
      }),
      q.subsection([q.languageSelect("language")], {
        when: (data) => data.isInterpreterNeeded === true,
      }),
    ],
  },
  {
    id: "pronouns",
    title: "Do you want to share your pronouns with the court staff?",
    questions: [
      q.yesNo("isOkayToSharePronouns", {
        reviewLabel: "Okay to share pronouns?",
      }),
      q.subsection([q.pronounSelect()], {
        when: (data) => data.isOkayToSharePronouns === true,
      }),
    ],
  },
  {
    id: "mothers-maiden-name",
    title: "What is your mother's maiden name?",
    description:
      "The court requests this information in order to look up past court records and verify your identity.",
    questions: [
      q.shortText("mothersLastName", { label: "Mother's maiden name" }),
      q.banner(
        "The maiden name is the last name (or family name) of your mother (or guardian) before marriage.",
      ),
    ],
  },
  {
    id: "indigency-basis",
    title: "Do any of the following cases apply to you?",
    description:
      'If so, we will help you file a fee waiver with the court. This is also known as an "Affidavit of Indigency".',
    questions: [
      q.radioGroup("indigencyBasis", {
        reviewLabel: "Reason for indigency",
        options: {
          "public-assistance":
            "I receive public assistance (TAFDC, EAEDC, Veterans Benefits, Medicaid, or SSI)",
          income: "My income is at or below the poverty level",
          "unable-to-pay":
            "I cannot pay without depriving myself or my dependents of food, shelter, or clothing",
          none: "None of the above",
        },
      }),
      q.costsTable({ when: (data) => data.indigencyBasis === "none" }),
      q.banner(
        `You may be able to get help covering filing fees through the [Massachusetts Transgender Political Coalition's Identity Document Assistance network](${MTPC_ASSISTANCE_URL}).`,
        { when: (data) => data.indigencyBasis === "none" },
      ),
    ],
  },
  {
    id: "public-assistance",
    title: "Which type of public assistance do you receive?",
    description: "Check all that apply.",
    when: (data) => data.indigencyBasis === "public-assistance",
    questions: [
      q.checkbox("isReceivingTAFDC", {
        label: "Transitional Aid to Families with Dependent Children (TAFDC)",
        reviewLabel: "Receiving TAFDC?",
      }),
      q.checkbox("isReceivingEAEDC", {
        label: "Emergency Aid to Elderly, Disabled or Children (EAEDC)",
        reviewLabel: "Receiving EAEDC?",
      }),
      q.checkbox("isReceivingVeteransBenefits", {
        label: "Massachusetts Veterans Benefits Programs",
        reviewLabel: "Receiving veterans benefits?",
      }),
      q.checkbox("isReceivingMedicaid", {
        label: "Medicaid (MassHealth)",
        reviewLabel: "Receiving Medicaid?",
      }),
      q.checkbox("isReceivingSSI", {
        label: "Supplemental Security Income (SSI)",
        reviewLabel: "Receiving SSI?",
      }),
    ],
  },
  {
    id: "income-poverty",
    title: "What is your income after taxes?",
    description:
      "We'll check whether your income qualifies you for a fee waiver based on the federal poverty level.",
    when: (data) => data.indigencyBasis === "income",
    questions: [
      q.number("incomeAmount", {
        label: "Income amount",
        minValue: 0,
        formatOptions: USD_FORMAT,
      }),
      q.radioGroup("incomePeriod", {
        label: "How often do you receive this income?",
        reviewLabel: "Income period",
        options: {
          weekly: "Weekly",
          biweekly: "Biweekly (every two weeks)",
          monthly: "Monthly",
          yearly: "Yearly",
        },
      }),
      q.number("householdSize", {
        label: "Total number of people in your household",
        reviewLabel: "Household size",
        minValue: 1,
      }),
      q.display(PovertyResult, {
        props: {
          aboveThresholdMessage: `You may still qualify for a fee waiver if paying court fees would mean going without food, shelter, or clothing. Go back and select **"I cannot pay without depriving myself or my dependents of food, shelter, or clothing"** instead. Alternatively, you can request assistance from the Massachusetts Transgender Political Coalition's [Identity Document Assistance](${MTPC_ASSISTANCE_URL}) network.`,
        },
      }),
      q.number("numberOfDependents", {
        label: "Number of dependents",
        minValue: 0,
      }),
      q.number("otherHouseholdIncome", {
        label: "Other household income (optional)",
        reviewLabel: "Other household income",
        description:
          "Any other income available to your household for the same period you entered above",
        minValue: 0,
        defaultValue: 0,
        formatOptions: USD_FORMAT,
      }),
    ],
  },
]);
