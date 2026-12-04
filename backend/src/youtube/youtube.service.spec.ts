import { describe, expect, it } from 'vitest';
import {
  isExerciseTitle,
  isoDurationToSeconds,
  parsePlaylistId,
  videoIdFromUrl,
} from './youtube.service.js';

describe('parsePlaylistId', () => {
  it('lấy list id từ URL playlist', () => {
    expect(
      parsePlaylistId('https://www.youtube.com/playlist?list=PLabc123456'),
    ).toBe('PLabc123456');
  });

  it('nhận id thô', () => {
    expect(parsePlaylistId('PLabc1234567890')).toBe('PLabc1234567890');
  });

  it('trả null khi rỗng/không hợp lệ', () => {
    expect(parsePlaylistId('')).toBeNull();
    expect(parsePlaylistId('abc')).toBeNull();
  });
});

describe('isExerciseTitle', () => {
  it('nhận diện bài tập/kiểm tra', () => {
    expect(isExerciseTitle('Bài tập cuối chương')).toBe(true);
    expect(isExerciseTitle('Exercise 3: loops')).toBe(true);
    expect(isExerciseTitle('Quiz - kiến thức cơ bản')).toBe(true);
  });

  it('không nhầm bài giảng thường', () => {
    expect(isExerciseTitle('Giới thiệu về NestJS')).toBe(false);
    expect(isExerciseTitle('The latest features')).toBe(false);
  });
});

describe('isoDurationToSeconds', () => {
  it('đổi ISO 8601 sang giây', () => {
    expect(isoDurationToSeconds('PT1H2M3S')).toBe(3723);
    expect(isoDurationToSeconds('PT10M')).toBe(600);
    expect(isoDurationToSeconds('PT45S')).toBe(45);
    expect(isoDurationToSeconds(undefined)).toBe(0);
  });
});

describe('videoIdFromUrl', () => {
  it('lấy v= từ URL watch', () => {
    expect(
      videoIdFromUrl('https://www.youtube.com/watch?v=AbC123'),
    ).toBe('AbC123');
    expect(videoIdFromUrl(null)).toBeNull();
    expect(videoIdFromUrl('không phải url')).toBeNull();
  });
});
