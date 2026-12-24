import { articleRepository } from './article.repository'

export const articleService = {
  list: () => articleRepository.findMany(),
  getById: (id: string) => articleRepository.findById(id),
  create: (data: unknown) => articleRepository.create(data),
  update: (id: string, data: unknown) => articleRepository.update(id, data),
  remove: (id: string) => articleRepository.remove(id),
  setImage: (id: string, url: string) => articleRepository.setImage(id, url),
  clearImage: (id: string) => articleRepository.clearImage(id),
}
