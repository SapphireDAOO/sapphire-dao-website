export const userInvoicesPageQuery = `
  query UserInvoicesPage(
    $address: String!
    $first: Int!
    $skip: Int!
    $includeOwned: Boolean!
    $includePaid: Boolean!
    $includeIssued: Boolean!
    $includeReceived: Boolean!
  ) {
    user(id: $address) {
      ownedSimpleInvoices(
        first: $first
        skip: $skip
        orderBy: lastActionTime
        orderDirection: desc
      ) @include(if: $includeOwned) {
        amountPaid
        contract
        escrow
        fee
        id
        invoiceNonce
        price
        expiresAt
        sellerActionDeadline
        state
        releaseAt
        lastActionTime
        buyer { id }
        seller { id }
        events { eventType txHash timestamp }
      }
      paidSimpleInvoices(
        first: $first
        skip: $skip
        orderBy: lastActionTime
        orderDirection: desc
      ) @include(if: $includePaid) {
        amountPaid
        contract
        escrow
        fee
        id
        invoiceNonce
        price
        expiresAt
        sellerActionDeadline
        state
        releaseAt
        lastActionTime
        buyer { id }
        seller { id }
        events { eventType txHash timestamp }
      }
      issuedAdvancedInvoices(
        first: $first
        skip: $skip
        orderBy: lastActionTime
        orderDirection: desc
      ) @include(if: $includeIssued) {
        amountPaid
        amountReleased
        amountRefunded
        sellerAmountReceivedAfterDispute
        buyerAmountReceivedAfterDispute
        contract
        escrow
        id
        invoiceNonce
        price
        state
        releaseAt
        lastActionTime
        paymentToken { id }
        seller { id }
        buyer { id }
        events { eventType txHash timestamp }
      }
      receivedAdvancedInvoices(
        first: $first
        skip: $skip
        orderBy: lastActionTime
        orderDirection: desc
      ) @include(if: $includeReceived) {
        amountPaid
        amountReleased
        amountRefunded
        sellerAmountReceivedAfterDispute
        buyerAmountReceivedAfterDispute
        contract
        escrow
        id
        invoiceNonce
        price
        state
        releaseAt
        lastActionTime
        paymentToken { id }
        seller { id }
        buyer { id }
        events { eventType txHash timestamp }
      }
    }
  }
`;

export const invoiceQuery = `query (
  $address: String!
  $first: Int! = 24
  $skip: Int! = 0
) {
  user (id: $address) {
    ownedSimpleInvoices (
      first: $first
      skip: $skip
      orderBy: lastActionTime
      orderDirection: desc
    ) {
      amountPaid
      contract
      escrow
      fee
      id
      invoiceId: invoiceNonce
      price
      expiresAt
      sellerActionDeadline
      state
      releaseAt
      lastActionTime
      buyer { id }
      seller { id }
      events { eventType txHash timestamp }
    }
    paidSimpleInvoices (
      first: $first
      skip: $skip
      orderBy: lastActionTime
      orderDirection: desc
    ) {
      amountPaid
      contract
      escrow
      fee
      id
      invoiceId: invoiceNonce
      price
      expiresAt
      sellerActionDeadline
      state
      releaseAt
      lastActionTime
      seller { id }
      buyer { id }
      events { eventType txHash timestamp }
    }
    issuedAdvancedInvoices (
      first: $first
      skip: $skip
      orderBy: lastActionTime
      orderDirection: desc
    ) {
      amountPaid
      amountReleased
      amountRefunded
      sellerAmountReceivedAfterDispute
      buyerAmountReceivedAfterDispute
      contract
      id
      invoiceId: invoiceNonce
      price
      state
      releaseAt
      lastActionTime
      paymentToken { id }
      seller { id }
      buyer { id }
      events { eventType txHash timestamp }
    }
    receivedAdvancedInvoices (
      first: $first
      skip: $skip
      orderBy: lastActionTime
      orderDirection: desc
    ) {
      amountPaid
      amountReleased
      amountRefunded
      sellerAmountReceivedAfterDispute
      buyerAmountReceivedAfterDispute
      contract
      id
      invoiceId: invoiceNonce
      price
      state
      releaseAt
      lastActionTime
      paymentToken { id }
      seller { id }
      buyer { id }
      events { eventType txHash timestamp }
    }
  }
}`;

export const paymentTokenQuery = `
  query PaymentToken($id: ID!) {
    paymentToken(id: $id) {
      id
      name
      decimal
    }
  }
`;

export const smartInvoiceQuery = `
  query ($id: ID!) {
    smartInvoice: advancedPaymentProcessor(id: $id) {
      amountPaid
      amountReleased
      amountRefunded
      sellerAmountReceivedAfterDispute
      buyerAmountReceivedAfterDispute
      contract
      escrow
      id
      invoiceId: invoiceNonce
      paymentToken { id }
      price
      state
      releaseAt
      lastActionTime
      seller { id }
      buyer { id }
      events { eventType txHash timestamp }
    }
  }
`;

export const metaInvoiceQuery = `
  query ($id: ID!) {
    metaInvoice(id: $id) {
      contract
      id
      invoiceId: invoiceNonce
      price
    }
  }
`;

export const invoiceOwnerQuery = `query Invoice($id: ID!) {
  invoice: simplePaymentProcessor(id: $id) {
    seller { id }
  }
}`;

// Just enough per invoice to count and sum by status. Pages by id,
// since The Graph caps `skip` at 5000.
export const userInvoiceTotalsQuery = `
  query UserInvoiceTotals(
    $address: String!
    $first: Int!
    $sellerAfter: String!
    $buyerAfter: String!
    $includeOwned: Boolean!
    $includePaid: Boolean!
    $includeIssued: Boolean!
    $includeReceived: Boolean!
  ) {
    user(id: $address) {
      ownedSimpleInvoices(
        first: $first
        orderBy: id
        where: { id_gt: $sellerAfter }
      )
        @include(if: $includeOwned) {
        id
        state
        price
        expiresAt
      }
      paidSimpleInvoices(
        first: $first
        orderBy: id
        where: { id_gt: $buyerAfter }
      )
        @include(if: $includePaid) {
        id
        state
        price
        expiresAt
      }
      issuedAdvancedInvoices(
        first: $first
        orderBy: id
        where: { id_gt: $sellerAfter }
      )
        @include(if: $includeIssued) {
        id
        state
        price
      }
      receivedAdvancedInvoices(
        first: $first
        orderBy: id
        where: { id_gt: $buyerAfter }
      )
        @include(if: $includeReceived) {
        id
        state
        price
      }
    }
  }
`;

// One id from each list is enough to know which dashboard tabs to offer.
export const userInvoiceKindsQuery = `
  query UserInvoiceKinds($address: String!) {
    user(id: $address) {
      ownedSimpleInvoices(first: 1) { id }
      paidSimpleInvoices(first: 1) { id }
      issuedAdvancedInvoices(first: 1) { id }
      receivedAdvancedInvoices(first: 1) { id }
    }
  }
`;
