import { CourseStatus, Course } from '../course.entity.js';
import type { SectionDetailResponse } from '../../sections/dto/section.response.js';

export interface CourseResponse {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  priceCents: number;
  status: CourseStatus;
  thumbnailKey: string | null;
  level: string | null;
  language: string | null;
  category: string | null;
  tags: string[];
  outcomes: string[];
  requirements: string[];
  targetAudience: string[];
  lessonCount: number;
  instructorId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CourseDetailResponse extends CourseResponse {
  sections: SectionDetailResponse[];
}

export function toCourseResponse(
  course: Course,
  lessonCount = 0,
): CourseResponse {
  return {
    id: course.id,
    title: course.title,
    slug: course.slug,
    description: course.description ?? null,
    priceCents: course.priceCents,
    status: course.status,
    thumbnailKey: course.thumbnailKey ?? null,
    level: course.level ?? null,
    language: course.language ?? null,
    category: course.category ?? null,
    tags: course.tags ?? [],
    outcomes: course.outcomes ?? [],
    requirements: course.requirements ?? [],
    targetAudience: course.targetAudience ?? [],
    lessonCount,
    instructorId: course.instructorId,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}
