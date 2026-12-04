import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { Role } from '../user/user.entity.js';
import { StudentsQueryDto } from './dto/students-query.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { InstructorService } from './instructor.service.js';

@Controller()
export class InstructorController {
  constructor(private readonly instructor: InstructorService) {}

  @Get('courses/:courseId/students')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  students(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: StudentsQueryDto,
  ) {
    return this.instructor.listStudents(courseId, user, query);
  }

  @Get('courses/:courseId/analytics')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  analytics(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.instructor.analytics(courseId, user);
  }

  @Patch('courses/:courseId/students/:studentId')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  updateStatus(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: UpdateStudentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.instructor.updateStatus(courseId, studentId, dto.status, user);
  }

  @Delete('courses/:courseId/students/:studentId')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  async remove(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.instructor.removeEnrolment(courseId, studentId, user);
  }

  @Get('courses/:courseId/students/export')
  @Roles(Role.INSTRUCTOR, Role.ADMIN)
  async export(
    @Param('courseId', ParseUUIDPipe) courseId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('format') format: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    if (format === 'xlsx') {
      const buffer = await this.instructor.exportXlsx(courseId, user);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="students-${courseId}.xlsx"`,
      );
      res.send(buffer);
      return;
    }

    const csv = await this.instructor.exportCsv(courseId, user);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="students-${courseId}.csv"`,
    );
    // BOM để Excel mở đúng UTF-8 (hiển thị tiếng Việt).
    res.send(`\uFEFF${csv}`);
  }
}
