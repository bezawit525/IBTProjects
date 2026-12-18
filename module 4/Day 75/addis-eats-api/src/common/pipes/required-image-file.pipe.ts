import {
  BadRequestException,
  FileTypeValidator,
  HttpStatus,
  Injectable,
  MaxFileSizeValidator,
  ParseFilePipe,
  type PipeTransform,
} from '@nestjs/common';

@Injectable()
export class RequiredImageFilePipe implements PipeTransform<
  Express.Multer.File,
  Promise<Express.Multer.File>
> {
  private readonly parsePipe = new ParseFilePipe({
    validators: [
      new MaxFileSizeValidator({ maxSize: 2 * 1024 * 1024 }),
      new FileTypeValidator({ fileType: /^image\/(jpeg|png|webp)$/ }),
    ],
    errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
  });

  transform(file: Express.Multer.File): Promise<Express.Multer.File> {
    if (!file) {
      throw new BadRequestException("File is required in field 'file'");
    }
    return this.parsePipe.transform(file);
  }
}
