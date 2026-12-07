import { Module } from '@nestjs/common';
import { ServiceProviderService } from './service-provider.service.js';
import { ServiceProviderController } from './service-provider.controller.js';

@Module({
  controllers: [ServiceProviderController],
  providers: [ServiceProviderService],
})
export class ServiceProviderModule {}
