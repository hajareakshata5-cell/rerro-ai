export function isVerifiedLiveResponse(
  response: Pick<Response, "headers">,
): boolean {
  return response.headers.get("X-RERRO-Analysis-Source") === "live";
}
