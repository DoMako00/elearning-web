import { describe, expect, it } from "vitest";
import { legacyCommunityRedirectTarget } from "./legacyCommunityRedirect";

describe("legacyCommunityRedirectTarget", () => {
  it("keeps room, discussion, other query parameters, and the hash", () => {
    const target = legacyCommunityRedirectTarget({
      pathname: "/community",
      search: "?roomId=room-1&postId=post-2&filter=qa",
      hash: "#replies",
    });
    const url = new URL(target, "https://student.example");

    expect(url.pathname).toBe("/messages");
    expect(url.searchParams.get("section")).toBe("communities");
    expect(url.searchParams.get("roomId")).toBe("room-1");
    expect(url.searchParams.get("postId")).toBe("post-2");
    expect(url.searchParams.get("filter")).toBe("qa");
    expect(url.hash).toBe("#replies");
  });

  it("maps room and discussion path segments into the unified route", () => {
    const target = legacyCommunityRedirectTarget({
      pathname: "/community/rooms/room%201/discussions/post-2",
      search: "",
      hash: "",
    });
    const url = new URL(target, "https://student.example");

    expect(url.pathname).toBe("/messages");
    expect(url.searchParams.get("section")).toBe("communities");
    expect(url.searchParams.get("roomId")).toBe("room 1");
    expect(url.searchParams.get("postId")).toBe("post-2");
  });
});
