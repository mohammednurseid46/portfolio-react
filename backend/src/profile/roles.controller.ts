import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { ProfileService } from './profile.service';

@Controller('roles')
@ApiTags('About')
export class RolesController {
  constructor(private readonly profile: ProfileService) {}

  @Public() @Get()
  @ApiOperation({
    summary: 'Get public profile roles',
    description: 'Returns the role titles configured on the public profile as a JSON string array. This endpoint requires no authentication or request body.',
  })
  @ApiResponse({ status: 200, description: 'JSON array of public roles.' })
  get() { return this.profile.getRoles(); }
}
