import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { LessonType } from '../lessons/lesson.entity.js';
import { LessonsService } from '../lessons/lessons.service.js';
import { SectionsService } from '../sections/sections.service.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import type { YoutubeImportDto } from './dto/youtube-import.dto.js';

const YOUTUBE_API = 'https://www.googleapis.com/youtube/v3';

export interface PlaylistVideo {
  videoId: string;
  title: string;
  durationSec: number;
  thumbnail: string | null;
  url: string;
  isExercise: boolean;
}

export interface PlaylistPreview {
  playlistId: string;
  videos: PlaylistVideo[];
}

// Từ khoá gợi ý video là bài tập/kiểm tra (không phải bài giảng).
const EXERCISE_PATTERNS = [
  /bài tập/i,
  /bai tap/i,
  /luyện tập/i,
  /luyen tap/i,
  /trắc nghiệm/i,
  /trac nghiem/i,
  /đáp án/i,
  /dap an/i,
  /thực hành/i,
  /thuc hanh/i,
  /\bexercise/i,
  /\bassignment/i,
  /\bhomework/i,
  /\bquiz/i,
  /\bpractice\b/i,
  /\bsolution/i,
];

export function isExerciseTitle(title: string): boolean {
  return EXERCISE_PATTERNS.some((pattern) => pattern.test(title));
}

export function parsePlaylistId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    const list = url.searchParams.get('list');
    return list || null;
  } catch {
    return /^[A-Za-z0-9_-]{10,}$/.test(trimmed) ? trimmed : null;
  }
}

export function videoIdFromUrl(content: string | null): string | null {
  if (!content) return null;
  try {
    return new URL(content).searchParams.get('v');
  } catch {
    return null;
  }
}

export function isoDurationToSeconds(value: string | undefined): number {
  if (!value) return 0;
  const match = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value);
  if (!match) return 0;
  const [, d, h, m, s] = match.map((part) => Number(part ?? 0));
  return d * 86400 + h * 3600 + m * 60 + s;
}

@Injectable()
export class YoutubeService {
  constructor(
    private readonly config: ConfigService,
    @Inject(DataSource) private readonly source: DataSource,
    private readonly lessons: LessonsService,
    private readonly sections: SectionsService,
  ) {}

  private apiKey(): string {
    const key = this.config.get<string>('YOUTUBE_API_KEY');
    if (!key) {
      throw new ServiceUnavailableException(
        'YouTube import chưa cấu hình (thiếu YOUTUBE_API_KEY)',
      );
    }
    return key;
  }

  async preview(url: string): Promise<PlaylistPreview> {
    const key = this.apiKey();
    const playlistId = parsePlaylistId(url);
    if (!playlistId) throw new BadRequestException('URL playlist không hợp lệ');

    const raw = await this.fetchPlaylistItems(playlistId, key);

    // Lọc trùng: giữ video đầu tiên cho mỗi videoId.
    const seen = new Set<string>();
    const unique = raw.filter((item) => {
      if (seen.has(item.videoId)) return false;
      seen.add(item.videoId);
      return true;
    });

    const durations = await this.fetchDurations(
      unique.map((item) => item.videoId),
      key,
    );

    return {
      playlistId,
      videos: unique.map((item) => ({
        videoId: item.videoId,
        title: item.title,
        durationSec: durations.get(item.videoId) ?? 0,
        thumbnail: item.thumbnail,
        url: `https://www.youtube.com/watch?v=${item.videoId}`,
        isExercise: isExerciseTitle(item.title),
      })),
    };
  }

  async importToCourse(
    courseId: string,
    dto: YoutubeImportDto,
    user: AuthenticatedUser,
  ): Promise<{ sectionId: string; created: number; skipped: number }> {
    let sectionId = dto.sectionId;
    if (!sectionId) {
      const section = await this.sections.create(
        courseId,
        { title: dto.sectionTitle?.trim() || 'Bài giảng YouTube' },
        user,
      );
      sectionId = section.id;
    }

    // Đã có sẵn video nào trong khóa (mọi section) → bỏ qua khi import.
    const existing = await this.source.query<{ content: string | null }[]>(
      `SELECT l."content" AS content FROM "lessons" l
        INNER JOIN "sections" s ON s.id = l."sectionId"
        WHERE s."courseId" = $1`,
      [courseId],
    );
    const existingIds = new Set(
      existing
        .map((row) => videoIdFromUrl(row.content))
        .filter((id): id is string => !!id),
    );

    let created = 0;
    let skipped = 0;
    for (const video of dto.videos) {
      if (existingIds.has(video.videoId)) {
        skipped++;
        continue;
      }
      await this.lessons.create(
        sectionId,
        {
          title: video.title.slice(0, 200),
          content: `https://www.youtube.com/watch?v=${video.videoId}`,
          type: LessonType.VIDEO,
          durationSec: video.durationSec ?? 0,
        },
        user,
      );
      existingIds.add(video.videoId);
      created++;
    }

    return { sectionId, created, skipped };
  }

  private async fetchPlaylistItems(
    playlistId: string,
    key: string,
  ): Promise<{ videoId: string; title: string; thumbnail: string | null }[]> {
    const items: { videoId: string; title: string; thumbnail: string | null }[] =
      [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        part: 'snippet,contentDetails',
        maxResults: '50',
        playlistId,
        key,
      });
      if (pageToken) params.set('pageToken', pageToken);
      const response = await fetch(`${YOUTUBE_API}/playlistItems?${params}`);
      if (!response.ok) {
        throw new ServiceUnavailableException(
          `YouTube API lỗi (${response.status})`,
        );
      }
      const data = (await response.json()) as {
        items?: {
          contentDetails?: { videoId?: string };
          snippet?: {
            title?: string;
            thumbnails?: { default?: { url?: string } };
          };
        }[];
        nextPageToken?: string;
      };
      for (const item of data.items ?? []) {
        const videoId = item.contentDetails?.videoId;
        if (!videoId) continue;
        items.push({
          videoId,
          title: item.snippet?.title ?? '(không có tiêu đề)',
          thumbnail: item.snippet?.thumbnails?.default?.url ?? null,
        });
      }
      pageToken = data.nextPageToken;
    } while (pageToken);
    return items;
  }

  private async fetchDurations(
    videoIds: string[],
    key: string,
  ): Promise<Map<string, number>> {
    const durations = new Map<string, number>();
    for (let i = 0; i < videoIds.length; i += 50) {
      const params = new URLSearchParams({
        part: 'contentDetails',
        id: videoIds.slice(i, i + 50).join(','),
        key,
      });
      const response = await fetch(`${YOUTUBE_API}/videos?${params}`);
      if (!response.ok) continue;
      const data = (await response.json()) as {
        items?: { id?: string; contentDetails?: { duration?: string } }[];
      };
      for (const video of data.items ?? []) {
        if (video.id) {
          durations.set(video.id, isoDurationToSeconds(video.contentDetails?.duration));
        }
      }
    }
    return durations;
  }
}
