"use client";

import { useEffect, useRef } from "react";
import { io } from "socket.io-client";

const API_URL = process.env.NEXT_PUBLIC_LMS_API_URL ?? "http://localhost:3000";

// Lắng nghe thay đổi của khóa học qua WebSocket (room course:<id>) để học viên
// tự tải lại khi giảng viên sửa nội dung. onChanged được giữ trong ref nên không
// cần đưa vào deps — kết nối chỉ dựng lại khi courseId hoặc token đổi.
export function useCourseRealtime(
  courseId: string,
  token: string | undefined,
  onChanged: () => void,
) {
  const handler = useRef(onChanged);

  useEffect(() => {
    handler.current = onChanged;
  }, [onChanged]);

  useEffect(() => {
    if (!token) return;

    const socket = io(API_URL, {
      auth: { token },
      transports: ["websocket"],
    });
    const join = () => socket.emit("join_course", { courseId });

    socket.on("connect", join);
    socket.on("course.changed", () => handler.current());

    return () => {
      socket.emit("leave_course", { courseId });
      socket.off("connect", join);
      socket.off("course.changed");
      socket.disconnect();
    };
  }, [courseId, token]);
}
