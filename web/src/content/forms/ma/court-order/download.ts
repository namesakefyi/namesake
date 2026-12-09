import affidavitOfIndigency from "#content/pdfs/ma/affidavit-of-indigency";
import cjp27 from "#content/pdfs/ma/cjp27-petition-to-change-name-of-adult";
import cjp34, {
  fillCjp34,
} from "#content/pdfs/ma/cjp34-cori-and-wms-release-request";
import { defineDownload } from "#lib/forms/defineForm";
import { formatDateMMDDYYYY } from "#lib/utils/formatDateMMDDYYYY";
import { formatFullName } from "#lib/utils/formatFullName";
import { formatLanguage } from "#lib/utils/formatLanguage";
import { joinPronouns } from "#lib/utils/joinPronouns";
import courtOrder from "./index";
import { qualifiesForFeeWaiver } from "./steps";

const filingFeeAndSurcharge = (courtOrder.costs ?? []).reduce(
  (total, cost) => total + cost.amount,
  0,
);

export default defineDownload({
  title: "Massachusetts Court Order",
  instructions: [
    "Do not sign the Petition to Change Name (CJP 27) until in the presence of a notary.",
    "Review all documents carefully.",
    "File with the Probate and Family Court in your county.",
    {
      text: "File the Affidavit of Indigency with your petition to have your court fees waived.",
      when: qualifiesForFeeWaiver,
    },
    "Remember to bring a certified copy of your birth certificate and certified copies of any previous name changes.",
  ],
  pdfs: [
    {
      pdf: cjp27,
      fill: (data) => ({
        petitionerFirstName: data.oldFirstName,
        petitionerMiddleName: data.oldMiddleName,
        petitionerLastName: data.oldLastName,
        county: data.residenceCounty,
        oldFirstName: data.oldFirstName,
        oldMiddleName: data.oldMiddleName,
        oldLastName: data.oldLastName,
        birthplaceCity: data.birthplaceCity,
        birthplaceState: data.birthplaceState,
        dateOfBirth: formatDateMMDDYYYY(data.dateOfBirth),
        residenceStreetAddress: data.residenceStreetAddress,
        residenceSteetAddress2: data.residenceStreetAddress2,
        residenceCity: data.residenceCity,
        residenceState: data.residenceState,
        residenceZipCode: data.residenceZipCode,
        mailingStreetAddress: data.mailingStreetAddress,
        mailingStreetAddress2: data.mailingStreetAddress2,
        mailingCity: data.mailingCity,
        mailingState: data.mailingState,
        mailingZipCode: data.mailingZipCode,
        email: data.email,
        phoneNumber: data.phoneNumber,
        hasPreviousNameChangeTrue: data.hasPreviousNameChange,
        hasPreviousNameChangeFalse: data.hasPreviousNameChange === false,
        previousNameFrom: data.previousNameFrom,
        previousNameTo: data.previousNameTo,
        previousNameReason: data.previousNameReason,
        shouldReturnOriginalDocuments: true,
        hasUsedOtherNameOrAliasTrue: data.hasUsedOtherNameOrAlias,
        hasUsedOtherNameOrAliasFalse: data.hasUsedOtherNameOrAlias === false,
        otherNamesOrAliases: data.otherNamesOrAliases,
        newFirstName: data.newFirstName,
        newMiddleName: data.newMiddleName,
        newLastName: data.newLastName,
        reasonForChangingName: data.reasonForChangingName,
        hasNoRecordOfOtherStateConvictionsProbationParole:
          data.hasNoRecordOfOtherStateConvictionsProbationParole,
        isInterpreterNeeded: data.isInterpreterNeeded,
        language: formatLanguage(data.language),
        isOkayToSharePronouns: data.isOkayToSharePronouns,
        pronouns: joinPronouns(data.pronouns, data.otherPronouns),
      }),
    },
    { pdf: cjp34, fill: fillCjp34 },
    {
      pdf: affidavitOfIndigency,
      when: qualifiesForFeeWaiver,
      fill: (data) => ({
        courtName: undefined,
        caseNameAndNumber: undefined,
        applicantName: formatFullName(data, "oldName"),
        residenceStreetAddress: data.residenceStreetAddress,
        residenceCity: data.residenceCity,
        residenceStateAndZip:
          [data.residenceState, data.residenceZipCode]
            .filter(Boolean)
            .join(" ") || undefined,

        // Section A: Public assistance
        isReceivingPublicAssistance:
          data.indigencyBasis === "public-assistance",
        isReceivingTAFDC: data.isReceivingTAFDC,
        isReceivingMedicaid: data.isReceivingMedicaid,
        isReceivingEAEDC: data.isReceivingEAEDC,
        isReceivingSSI: data.isReceivingSSI,
        isReceivingVeteransBenefits: data.isReceivingVeteransBenefits,

        // Section B: Income at or below poverty level
        dollarAmount: data.incomeAmount,
        isUnderPovertyLevel: data.indigencyBasis === "income",
        perWeek: data.incomePeriod === "weekly",
        biweekly: data.incomePeriod === "biweekly",
        perMonth: data.incomePeriod === "monthly",
        perYear: data.incomePeriod === "yearly",
        householdSize: data.householdSize,
        numberOfDependents: data.numberOfDependents,
        otherHouseholdIncome: data.otherHouseholdIncome,

        // Section C: Unable to pay
        isUnableToPay: data.indigencyBasis === "unable-to-pay",
        shouldWaiveFilingFeeAndSurcharge: true,
        filingFeeAndSurcharge: String(filingFeeAndSurcharge),
        shouldWaiveFilingFeeAndSurchargeForAppeal: false,
        filingFeeAndSurchargeForAppeal: undefined,
        shouldWaiveFeesForCourtSummons: false,
        feesForCourtSummons: undefined,
        shouldWaiveOtherFeesSection2: false,
        otherFeesSection2: undefined,
        otherFeesSection2Details: undefined,
        applySubstitutionSection2: false,
        substitutionDetailsSection2: undefined,
        shouldWaiveExpertServices: false,
        costOfExpertServices: undefined,
        expertServicesDetails: undefined,
        shouldWaiveCostOfTranscription: false,
        costOfTranscription: undefined,
        shouldWaiveRecordingOfTrialForAppeal: false,
        shouldWaiveAppealBond: false,
        shouldWaiveCostOfWrittenTranscriptPreparation: false,
        costOfWrittenTranscriptPreparation: undefined,
        shouldWaiveOtherFeesSection3: false,
        otherFeesSection3: undefined,
        otherFeesSection3Details: undefined,
        applySubstitutionSection3: false,
        substitutionDetailsSection3: undefined,
      }),
    },
  ],
});
