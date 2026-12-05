/** Wait for optional runtime adapters before startup triggers API calls. */
export async function bootstrapApplication(
  useMock: boolean,
  registerMocks: () => Promise<unknown>,
  startApplication: () => void,
  handleError: (error: unknown) => void
): Promise<void> {
  try {
    if (useMock) await registerMocks()
    startApplication()
  } catch (error) {
    handleError(error)
  }
}
