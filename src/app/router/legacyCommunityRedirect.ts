type LegacyCommunityLocation = {
  pathname: string;
  search: string;
  hash: string;
};

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

export function legacyCommunityRedirectTarget(location: LegacyCommunityLocation): string {
  const params = new URLSearchParams(location.search);
  params.set("section", "communities");

  const remainder = location.pathname.replace(/^\/community(?:\/|$)/, "");
  const segments = remainder.split("/").filter(Boolean).map(decodeSegment);
  if (segments[0] === "rooms" || segments[0] === "room") segments.shift();

  const discussionIndex = segments.findIndex((segment) => ["discussions", "discussion", "posts", "post", "threads", "thread"].includes(segment.toLowerCase()));
  const roomParam = params.get("roomId") ?? params.get("communityRoomId") ?? params.get("room");
  const postParam = params.get("postId") ?? params.get("discussionId") ?? params.get("threadId");
  const pathRoomId = discussionIndex === 0 ? null : segments[0];
  const pathPostId = discussionIndex >= 0
    ? segments[discussionIndex + 1]
    : segments.length > 1
      ? segments[segments.length - 1]
      : null;

  const roomId = roomParam ?? pathRoomId;
  const postId = postParam ?? pathPostId;
  if (roomId) params.set("roomId", roomId);
  if (postId) params.set("postId", postId);

  const query = params.toString();
  return `/messages${query ? `?${query}` : ""}${location.hash}`;
}
