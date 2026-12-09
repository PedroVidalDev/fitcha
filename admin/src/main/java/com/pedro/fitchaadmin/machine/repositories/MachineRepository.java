package com.pedro.fitchaadmin.machine.repositories;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.pedro.fitchaadmin.machine.entities.Machine;

public interface MachineRepository extends JpaRepository<Machine, String> {
    @Query(
            value = """
                    SELECT * FROM tb_machines m
                    WHERE (:category = '' OR m.category_key = :category)
                      AND (
                          :pattern = ''
                          OR LOWER(m.name) LIKE :pattern
                          OR LOWER(m.slug) LIKE :pattern
                          OR LOWER(m.category_key) LIKE :pattern
                          OR LOWER(COALESCE(m.description, '')) LIKE :pattern
                          OR LOWER(CAST(m.aliases AS TEXT)) LIKE :pattern
                      )
                    ORDER BY m.category_key ASC, LOWER(m.name) ASC, m.id ASC
                    """,
            countQuery = """
                    SELECT COUNT(*) FROM tb_machines m
                    WHERE (:category = '' OR m.category_key = :category)
                      AND (
                          :pattern = ''
                          OR LOWER(m.name) LIKE :pattern
                          OR LOWER(m.slug) LIKE :pattern
                          OR LOWER(m.category_key) LIKE :pattern
                          OR LOWER(COALESCE(m.description, '')) LIKE :pattern
                          OR LOWER(CAST(m.aliases AS TEXT)) LIKE :pattern
                      )
                    """,
            nativeQuery = true
    )
    Page<Machine> searchPage(
            @Param("pattern") String pattern,
            @Param("category") String category,
            Pageable pageable
    );

    boolean existsBySlug(String slug);

    boolean existsBySlugAndIdNot(String slug, String id);
}
