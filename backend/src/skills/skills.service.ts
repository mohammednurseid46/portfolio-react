import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { compactPositions } from '../common/utils/compact-positions';
import { SkillDto, UpdateSkillDto } from './dto/skill.dto';
@Injectable()
export class SkillsService {
  constructor(private readonly prisma: PrismaService) {}
  findAll() { return this.prisma.skill.findMany({ orderBy: { position: 'asc' } }); }
  create(dto: SkillDto) { return this.prisma.skill.create({ data: dto }); }
  update(id: string, dto: UpdateSkillDto) { return this.prisma.skill.update({ where: { id }, data: dto }).catch(() => { throw new NotFoundException('Skill not found'); }); }
  async remove(id: string) {
    return this.prisma.$transaction(async (transaction) => {
      const skill = await transaction.skill.findUnique({ where: { id }, select: { id: true } });
      if (!skill) throw new NotFoundException('Skill not found');

      const deleted = await transaction.skill.delete({ where: { id } });
      const remaining = await transaction.skill.findMany({
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
        select: { id: true, position: true },
      });
      await compactPositions(remaining, (itemId, position) =>
        transaction.skill.update({ where: { id: itemId }, data: { position } }),
      );
      return deleted;
    });
  }
}
