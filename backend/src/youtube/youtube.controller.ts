import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { Role } from '../user/user.entity.js';
import { YoutubeImportDto } from './dto/youtube-import.dto.js';
import { YoutubeService } from './youtube.service.js';

@Controller()
export class YoutubeController {
  constructor(private readonly youtube: YoutubeService) {}

  @Get('youtube/playlist')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  preview(@Query('url') url: string) {
    return this.youtube.preview(url ?? '');
  }

  @Post('courses/:courseId/youtube-import')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  import(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Body() dto: YoutubeImportDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.youtube.importToCourse(courseId, dto, user);
  }
}
