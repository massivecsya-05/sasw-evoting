export function voterErrorMessage(code?: string): string {
  switch (code) {
    case 'INVALID':
      return 'We could not match that username and voting code. Check both and try again.'
    case 'NO_CODE':
      return 'No voting code has been issued for this username yet. Contact the association.'
    case 'ALREADY_VOTED':
      return 'This username has already cast a ballot.'
    case 'ELECTION_CLOSED':
      return 'Voting is not open right now.'
    case 'BAD_BALLOT':
    case 'BAD_SELECTION':
      return 'Your ballot could not be recorded. Please reselect your candidates and try again.'
    default:
      return 'Something went wrong. Please try again.'
  }
}
